// WebCrypto reference for Mercury E2EE v1, mirroring src/lib/e2e.ts exactly.
// Usage:
//   node tool/e2e_web.mjs gen  > test/fixtures/e2e_v1.json   (make fixtures)
//   node tool/e2e_web.mjs verify <file.json>                  (open envelopes made by Dart)
import { webcrypto as crypto } from "node:crypto";
import { readFileSync } from "node:fs";

const subtle = crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();
const INFO = enc.encode("mercury-e2e-v1");
const ECDH = { name: "ECDH", namedCurve: "P-256" };

const b64u = (buf) => Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString("base64url");
const unb64u = (s) => new Uint8Array(Buffer.from(s, "base64url"));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

async function keyIdOf(spki) {
  const h = await subtle.digest("SHA-256", unb64u(spki));
  return Buffer.from(h).toString("hex").slice(0, 32);
}

async function passKey(password, salt, iter) {
  const base = await subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function wrapBackup(pkcs8, password, iter) {
  const salt = rand(16), iv = rand(12);
  const k = await passKey(password, salt, iter);
  const ct = await subtle.encrypt({ name: "AES-GCM", iv }, k, pkcs8);
  return { v: 1, kdf: "pbkdf2-sha256", iter, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct) };
}
async function unwrapBackup(b, password) {
  const k = await passKey(password, unb64u(b.salt), b.iter);
  return subtle.decrypt({ name: "AES-GCM", iv: unb64u(b.iv) }, k, unb64u(b.ct));
}
const importPriv = (pkcs8) => subtle.importKey("pkcs8", pkcs8, ECDH, false, ["deriveBits"]);
const importPub = (spki) => subtle.importKey("spki", unb64u(spki), ECDH, true, []);

async function pairKey(myKeyId, priv, peerKeyId, peerPub) {
  const bits = await subtle.deriveBits({ name: "ECDH", public: peerPub }, priv, 256);
  const hk = await subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const salt = enc.encode([myKeyId, peerKeyId].sort().join(":"));
  return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: INFO }, hk, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey"]);
}

async function makeUser(id, password, iter) {
  const pair = await subtle.generateKey(ECDH, true, ["deriveBits"]);
  const spki = b64u(await subtle.exportKey("spki", pair.publicKey));
  const pkcs8 = await subtle.exportKey("pkcs8", pair.privateKey);
  return { id, spki, keyId: await keyIdOf(spki), pkcs8: b64u(pkcs8), password, backup: await wrapBackup(pkcs8, password, iter), priv: pair.privateKey, pub: pair.publicKey };
}

async function encryptBody(me, members, body, mentions = []) {
  const mk = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = rand(12);
  const inner = { text: body.text, attachments: body.attachments, kind: "text" };
  const ct = await subtle.encrypt({ name: "AES-GCM", iv }, mk, enc.encode(JSON.stringify(inner)));
  const keys = {};
  for (const m of members) {
    const wiv = rand(12);
    const w = await subtle.wrapKey("raw", mk, await pairKey(me.keyId, me.priv, m.keyId, m.pub), { name: "AES-GCM", iv: wiv });
    keys[m.id] = { k: m.keyId, iv: b64u(wiv), w: b64u(w) };
  }
  return JSON.stringify({ kind: "e2e", reply_to: body.reply_to ?? null, mentions, e2e: { v: 1, sk: me.keyId, iv: b64u(iv), ct: b64u(ct), keys } });
}

async function decryptOuter(outer, me, sender) {
  const parsed = JSON.parse(outer);
  const e = parsed.e2e;
  const slot = e.keys[me.id];
  if (!slot || slot.k !== me.keyId) throw new Error("not for this key");
  if (sender.keyId !== e.sk) throw new Error("sender key changed");
  const mk = await subtle.unwrapKey("raw", unb64u(slot.w), await pairKey(me.keyId, me.priv, sender.keyId, sender.pub), { name: "AES-GCM", iv: unb64u(slot.iv) }, "AES-GCM", false, ["decrypt"]);
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: unb64u(e.iv) }, mk, unb64u(e.ct));
  return { ...JSON.parse(dec.decode(pt)), reply_to: parsed.reply_to ?? null };
}

async function safetyCode(a, b) {
  const h = new Uint8Array(await subtle.digest("SHA-256", enc.encode([a, b].sort().join("|"))));
  const g = [];
  for (let i = 0; i < 12; i += 2) g.push(String(((h[i] << 8) | h[i + 1]) % 100000).padStart(5, "0"));
  return g.join(" ");
}

const pub = (u) => ({ id: u.id, spki: u.spki, keyId: u.keyId, pkcs8: u.pkcs8, password: u.password, backup: u.backup });

async function loadUser(u) {
  const pkcs8 = await unwrapBackup(u.backup, u.password);
  return { ...u, priv: await importPriv(pkcs8), pub: await importPub(u.spki) };
}

const [, , cmd, file] = process.argv;
if (cmd === "gen") {
  const alice = await makeUser("alice", "correct horse battery", 1000);
  const bob = await makeUser("bob", "hunter2-hunter2", 1000);
  const carol = await makeUser("carol", "carol-pass-123", 1000);
  const body = { text: "Hello from the web 🔒 — ünïcödé", reply_to: "m-parent", attachments: [{ url: "https://x/y.png", name: "y.png", mime: "image/png", size: 1234, w: 10, h: 20 }] };
  const dm = await encryptBody(alice, [alice, bob], body, ["bob"]);
  const group = await encryptBody(bob, [bob, alice, carol], { text: "group hi" });
  console.log(JSON.stringify({
    note: "Generated by tool/e2e_web.mjs with WebCrypto, same algorithms as src/lib/e2e.ts",
    users: [pub(alice), pub(bob), pub(carol)],
    // 600k-round backup to prove the production iteration count works.
    alice_backup_600k: await wrapBackup(unb64u(alice.pkcs8), alice.password, 600000),
    messages: [
      { id: "dm", sender: "alice", outer: dm, expect: { text: body.text, reply_to: "m-parent", attachments: body.attachments, mentions: ["bob"] }, readers: ["alice", "bob"], not: ["carol"] },
      { id: "group", sender: "bob", outer: group, expect: { text: "group hi", reply_to: null }, readers: ["alice", "bob", "carol"], not: [] },
    ],
    safety: { a: alice.spki, b: bob.spki, code: await safetyCode(alice.spki, bob.spki) },
  }, null, 2));
} else if (cmd === "verify") {
  // Input from Dart: { users:[{id,spki,keyId,password,backup}], messages:[{sender, outer, readers, expect:{text}}] }
  const j = JSON.parse(readFileSync(file, "utf8"));
  const users = Object.fromEntries(await Promise.all(j.users.map(async (u) => [u.id, await loadUser(u)])));
  for (const u of Object.values(users)) if ((await keyIdOf(u.spki)) !== u.keyId) throw new Error(`bad key id for ${u.id}`);
  let n = 0;
  for (const m of j.messages) {
    for (const r of m.readers) {
      const got = await decryptOuter(m.outer, users[r], users[m.sender]);
      if (got.text !== m.expect.text) throw new Error(`text mismatch for ${r}: ${got.text}`);
      if ((got.reply_to ?? null) !== (m.expect.reply_to ?? null)) throw new Error("reply_to mismatch");
      n++;
    }
  }
  if (j.safety && (await safetyCode(j.safety.a, j.safety.b)) !== j.safety.code) throw new Error("safety code mismatch");
  console.log(`ok: web opened ${n} Dart envelopes`);
} else {
  console.error("usage: gen | verify <file>");
  process.exit(2);
}
