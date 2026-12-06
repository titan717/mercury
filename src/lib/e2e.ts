/**
 * End-to-end encryption for DMs and group chats.
 *
 * Identity: one P-256 ECDH key pair per account, made on this device. The public half is
 * published (base64url SPKI, id = first 16 bytes of SHA-256 in hex). The private half is
 * backed up to the server encrypted with a key derived from the account password
 * (PBKDF2-SHA256, 600k rounds, AES-256-GCM), so any of your devices can open it after
 * signing in and the server never can. On this device it lives in IndexedDB as a
 * non-extractable CryptoKey.
 *
 * Messages: the body (text, reply, attachments) is AES-256-GCM encrypted with a fresh
 * random key. That key is wrapped for each member (including me) with AES-GCM under a
 * key derived from ECDH(my identity, their identity) + HKDF-SHA256.
 *
 * openBody() stays synchronous: decrypted bodies are cached, and a miss starts the
 * decrypt and refreshes the chat when it lands.
 */
import { setOpener, type MessageBody } from "@shared";
import { apiRaw } from "./api";
import { USE_MOCKS } from "../config";

const ITER = 600_000;
const INFO = new TextEncoder().encode("mercury-e2e-v1");
const DB_NAME = "mercury-e2e";
const enc = new TextEncoder();
const dec = new TextDecoder();

export interface E2EPayload {
  v: 1;
  sk: string;
  iv: string;
  ct: string;
  keys: Record<string, { k: string; iv: string; w: string }>;
}

interface Mine {
  userId: string;
  keyId: string;
  spki: string;
  priv: CryptoKey;
  pub: CryptoKey;
}

interface Peer {
  keyId: string;
  spki: string;
  pub: CryptoKey;
}

let mine: Mine | null = null;
let published: boolean | null = null;
const peers = new Map<string, Peer | null>();
const pairKeys = new Map<string, Promise<CryptoKey>>();
const opened = new Map<string, MessageBody>();
const failed = new Set<string>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

/* ---------- small helpers ---------- */

export function b64u(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64u(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const subtle = () => globalThis.crypto?.subtle;

export function supported(): boolean {
  return !USE_MOCKS && !!subtle() && typeof indexedDB !== "undefined";
}

export async function keyIdOf(spki: string): Promise<string> {
  const h = await subtle().digest("SHA-256", unb64u(spki));
  return Array.from(new Uint8Array(h))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

function notify() {
  for (const l of listeners) l();
}

/** Subscribe to "something new was decrypted / unlocked". */
export function onE2EChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---------- IndexedDB ---------- */

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("keys");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function idbGet<T>(k: string): Promise<T | undefined> {
  const db = await idb();
  return new Promise((res, rej) => {
    const r = db.transaction("keys").objectStore("keys").get(k);
    r.onsuccess = () => res(r.result as T | undefined);
    r.onerror = () => rej(r.error);
  });
}

async function idbPut(k: string, v: unknown): Promise<void> {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction("keys", "readwrite");
    t.objectStore("keys").put(v, k);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

async function idbDel(k: string): Promise<void> {
  const db = await idb();
  return new Promise((res) => {
    const t = db.transaction("keys", "readwrite");
    t.objectStore("keys").delete(k);
    t.oncomplete = () => res();
    t.onerror = () => res();
  });
}

/* ---------- key backup (password wrapped) ---------- */

interface Backup {
  v: 1;
  kdf: "pbkdf2-sha256";
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

async function passKey(password: string, salt: Uint8Array<ArrayBuffer>, iter: number): Promise<CryptoKey> {
  const base = await subtle().importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function wrapBackup(pkcs8: ArrayBuffer, password: string): Promise<Backup> {
  const salt = rand(16);
  const iv = rand(12);
  const k = await passKey(password, salt, ITER);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, k, pkcs8);
  return { v: 1, kdf: "pbkdf2-sha256", iter: ITER, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct) };
}

async function unwrapBackup(b: Backup, password: string): Promise<ArrayBuffer> {
  const k = await passKey(password, unb64u(b.salt), b.iter);
  return subtle().decrypt({ name: "AES-GCM", iv: unb64u(b.iv) }, k, unb64u(b.ct));
}

const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;

async function importPriv(pkcs8: ArrayBuffer): Promise<CryptoKey> {
  return subtle().importKey("pkcs8", pkcs8, ECDH, false, ["deriveBits"]);
}

async function importPub(spki: string): Promise<CryptoKey> {
  return subtle().importKey("spki", unb64u(spki), ECDH, true, []);
}

async function remember(userId: string, keyId: string, spki: string, priv: CryptoKey) {
  const pub = await importPub(spki);
  mine = { userId, keyId, spki, priv, pub };
  published = true;
  peers.set(userId, { keyId, spki, pub });
  await idbPut(userId, { keyId, spki, priv }).catch(() => {});
  failed.clear();
  notify();
}

/* ---------- public: lifecycle ---------- */

/** Load this device's key (no password needed). Call once a session is known. */
export async function loadDeviceKey(userId: string): Promise<boolean> {
  if (!supported()) return false;
  if (mine?.userId === userId) return true;
  mine = null;
  try {
    const row = await idbGet<{ keyId: string; spki: string; priv: CryptoKey }>(userId);
    if (row?.priv) {
      mine = { userId, keyId: row.keyId, spki: row.spki, priv: row.priv, pub: await importPub(row.spki) };
      peers.set(userId, { keyId: row.keyId, spki: row.spki, pub: mine.pub });
      published = true;
      notify();
      return true;
    }
  } catch {
    /* private mode or blocked storage */
  }
  return false;
}

/**
 * Unlock (or create) the account key with the password the user just typed.
 * Safe to call after every login/signup; it never blocks sign-in on failure.
 */
export async function unlockWithPassword(userId: string, password: string): Promise<"ready" | "created" | "replaced" | "unsupported" | "failed"> {
  if (!supported()) return "unsupported";
  try {
    let current: { key_id: string; public_key: string; backup: Backup } | null = null;
    try {
      current = await apiRaw("GET /v1/me/e2e");
    } catch (e) {
      if ((e as { status?: number }).status !== 404) throw e;
    }
    if (current) {
      try {
        const pkcs8 = await unwrapBackup(current.backup, password);
        await remember(userId, current.key_id, current.public_key, await importPriv(pkcs8));
        return "ready";
      } catch {
        // Password changed through a reset link: the old backup can't be opened. Start a new key.
      }
    }
    const pair = (await subtle().generateKey(ECDH, true, ["deriveBits"])) as CryptoKeyPair;
    const spki = b64u(await subtle().exportKey("spki", pair.publicKey));
    const pkcs8 = await subtle().exportKey("pkcs8", pair.privateKey);
    const keyId = await keyIdOf(spki);
    const backup = await wrapBackup(pkcs8, password);
    await apiRaw("PUT /v1/me/e2e", {
      body: { public_key: spki, key_id: keyId, backup, ...(current ? { replace: true, password } : {}) },
    });
    await remember(userId, keyId, spki, await importPriv(pkcs8));
    return current ? "replaced" : "created";
  } catch {
    return "failed";
  }
}

/** After a password change, re-wrap the backup with the new password. */
export async function rewrapBackup(oldPassword: string, newPassword: string): Promise<void> {
  if (!supported()) return;
  try {
    const cur = await apiRaw<{ key_id: string; backup: Backup }>("GET /v1/me/e2e");
    const pkcs8 = await unwrapBackup(cur.backup, oldPassword);
    await apiRaw("PATCH /v1/me/e2e", { body: { key_id: cur.key_id, backup: await wrapBackup(pkcs8, newPassword) } });
  } catch {
    /* no key yet, or old password didn't open it: next login makes a fresh one */
  }
}

/** Does my account have a published key that this device hasn't unlocked? */
export async function needsUnlock(): Promise<boolean> {
  if (!supported() || mine) return false;
  if (published === null) {
    try {
      await apiRaw("GET /v1/me/e2e");
      published = true;
    } catch {
      published = false;
    }
  }
  return published;
}

export function isUnlocked(): boolean {
  return !!mine;
}

export async function forgetDevice(): Promise<void> {
  const id = mine?.userId;
  mine = null;
  published = null;
  peers.clear();
  pairKeys.clear();
  opened.clear();
  failed.clear();
  if (id) await idbDel(id);
}

/* ---------- peers ---------- */

export function forgetPeer(userId: string) {
  peers.delete(userId);
  for (const k of [...pairKeys.keys()]) if (k.includes(userId)) pairKeys.delete(k);
  failed.clear();
  notify();
}

async function fetchPeers(ids: string[]): Promise<void> {
  const need = ids.filter((id) => !peers.has(id));
  if (!need.length) return;
  const r = await apiRaw<{ keys: { user_id: string; key_id: string; public_key: string }[] }>("GET /v1/keys", {
    query: { user_ids: need.join(",") },
  });
  for (const id of need) peers.set(id, null);
  await Promise.all(
    r.keys.map(async (k) => {
      // Never trust a key whose id doesn't match its bytes.
      if ((await keyIdOf(k.public_key)) !== k.key_id) return;
      peers.set(k.user_id, { keyId: k.key_id, spki: k.public_key, pub: await importPub(k.public_key) });
    }),
  );
}

/** True when every member has a key and this device holds mine. */
export async function canEncrypt(memberIds: string[]): Promise<boolean> {
  if (!mine || !memberIds.length) return false;
  try {
    await fetchPeers(memberIds);
  } catch {
    return false;
  }
  return memberIds.every((id) => !!peers.get(id));
}

export function peerKey(userId: string): Peer | null | undefined {
  return peers.get(userId);
}

function pairKey(myKeyId: string, peer: Peer): Promise<CryptoKey> {
  const id = `${myKeyId}:${peer.keyId}`;
  let p = pairKeys.get(id);
  if (!p) {
    p = (async () => {
      const bits = await subtle().deriveBits({ name: "ECDH", public: peer.pub }, mine!.priv, 256);
      const hk = await subtle().importKey("raw", bits, "HKDF", false, ["deriveKey"]);
      const salt = enc.encode([myKeyId, peer.keyId].sort().join(":"));
      return subtle().deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: INFO }, hk, { name: "AES-GCM", length: 256 }, false, [
        "wrapKey",
        "unwrapKey",
      ]);
    })();
    pairKeys.set(id, p);
  }
  return p;
}

/* ---------- messages ---------- */

/** Encrypt a body for these members. Returns null when the chat can't be encrypted. */
export async function encryptBody(body: MessageBody, memberIds: string[], mentions: string[] = []): Promise<string | null> {
  if (!(await canEncrypt(memberIds))) return null;
  const me = mine!;
  const mk = await subtle().generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = rand(12);
  const inner: MessageBody = { text: body.text, attachments: body.attachments, kind: "text" };
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, mk, enc.encode(JSON.stringify(inner)));
  const keys: E2EPayload["keys"] = {};
  await Promise.all(
    memberIds.map(async (uid) => {
      const peer = peers.get(uid)!;
      const wiv = rand(12);
      const w = await subtle().wrapKey("raw", mk, await pairKey(me.keyId, peer), { name: "AES-GCM", iv: wiv });
      keys[uid] = { k: peer.keyId, iv: b64u(wiv), w: b64u(w) };
    }),
  );
  const payload: E2EPayload = { v: 1, sk: me.keyId, iv: b64u(iv), ct: b64u(ct), keys };
  const outer = JSON.stringify({ kind: "e2e", reply_to: body.reply_to ?? null, mentions, e2e: payload });
  opened.set(outer, { ...inner, reply_to: body.reply_to ?? null });
  return outer;
}

async function decryptOuter(outer: string, senderId: string): Promise<void> {
  const parsed = JSON.parse(outer) as { reply_to?: string | null; e2e: E2EPayload };
  const e = parsed.e2e;
  if (!mine) throw new Error("locked");
  const slot = e.keys[mine.userId];
  if (!slot || slot.k !== mine.keyId) throw new Error("not for this key");
  await fetchPeers([senderId]);
  let sender = peers.get(senderId);
  if (sender && sender.keyId !== e.sk) {
    // They may have rotated since; we can only open messages for their current key.
    throw new Error("sender key changed");
  }
  if (!sender) throw new Error("no sender key");
  const mk = await subtle().unwrapKey("raw", unb64u(slot.w), await pairKey(mine.keyId, sender), { name: "AES-GCM", iv: unb64u(slot.iv) }, "AES-GCM", false, [
    "decrypt",
  ]);
  const pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64u(e.iv) }, mk, unb64u(e.ct));
  const inner = JSON.parse(dec.decode(pt)) as MessageBody;
  opened.set(outer, { text: inner.text, attachments: inner.attachments, reply_to: parsed.reply_to ?? null, kind: "text" });
  sender = undefined;
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleRefresh() {
  if (refreshTimer) return;
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    notify();
  }, 16);
}

/** Sync opener used by openBody() for kind "e2e". */
function openE2E(outer: string, senderId: string | undefined): MessageBody {
  const hit = opened.get(outer);
  if (hit) return hit;
  let reply: string | null = null;
  try {
    reply = (JSON.parse(outer) as { reply_to?: string | null }).reply_to ?? null;
  } catch {
    /* ignore */
  }
  if (failed.has(outer) || !mine || !senderId) {
    return { kind: "e2e", reply_to: reply, locked: mine ? "unreadable" : "locked" } as MessageBody;
  }
  if (!inflight.has(outer)) {
    inflight.set(
      outer,
      decryptOuter(outer, senderId)
        .catch(() => void failed.add(outer))
        .finally(() => {
          inflight.delete(outer);
          scheduleRefresh();
        }),
    );
  }
  return { kind: "e2e", reply_to: reply, locked: "opening" } as MessageBody;
}

setOpener(openE2E);

/** Short human-checkable code for two keys (both sides see the same digits). */
export async function safetyCode(a: string, b: string): Promise<string> {
  const h = new Uint8Array(await subtle().digest("SHA-256", enc.encode([a, b].sort().join("|"))));
  const groups: string[] = [];
  for (let i = 0; i < 12; i += 2) groups.push(String(((h[i] << 8) | h[i + 1]) % 100000).padStart(5, "0"));
  return groups.join(" ");
}

export function myKey(): { keyId: string; spki: string } | null {
  return mine ? { keyId: mine.keyId, spki: mine.spki } : null;
}
