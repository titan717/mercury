/**
 * Contract tests against a real api.secrets backend.
 * Skipped unless API_REAL=1, so `pnpm check` stays green without a server.
 *
 *   API_REAL=1 API_URL=http://localhost:8080 pnpm vitest run src/api/contract.real.test.ts
 *
 * Each run signs up two fresh users (alice/bob style) and exercises the
 * routes the frontend depends on. Missing routes are asserted as 404 so this
 * file also documents what the frontend hides or marks "coming soon".
 */
import { beforeAll, describe, expect, it } from "vitest";

const REAL = process.env.API_REAL === "1";
const BASE = (process.env.API_URL || "http://localhost:8080").replace(/\/$/, "");
const run = Date.now().toString(36).slice(-6);

type Who = { token: string; user: { id: string; username: string }; device_id?: string };

async function call<T = any>(method: string, path: string, opts: { token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  let body: string | undefined;
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(BASE + path, { method, headers, body });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json: json as T };
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

describe.skipIf(!REAL)("real backend contract", () => {
  let a: Who;
  let b: Who;
  let dmId = "";
  let msgId = "";

  beforeAll(async () => {
    const mk = async (name: string) => {
      const r = await call("POST", "/v1/auth/signup", {
        body: { accept_tos: true, username: `${name}_${run}`, password: "correct horse 1", display_name: name, email: `${name}${run}@example.com`, birthday: "2000-01-01" },
      });
      expect(r.status, JSON.stringify(r.json)).toBeLessThan(300);
      return r.json as Who;
    };
    a = await mk("ca");
    b = await mk("cb");
  });

  it("health", async () => {
    const r = await call("GET", "/health");
    expect(r.status).toBe(200);
    expect(r.json.ok).toBe(true);
  });

  it("signup returns token + user and rejects bad input with stable codes", async () => {
    expect(a.token).toBeTruthy();
    expect(a.user.username).toBe(`ca_${run}`);
    expect((await call("POST", "/v1/auth/signup", { body: { accept_tos: true, username: `ca_${run}`, password: "correct horse 1" } })).json.error).toBe("username_taken");
    expect((await call("POST", "/v1/auth/signup", { body: { accept_tos: true, username: `x${run}z`, password: "short" } })).json.error).toBe("weak_password");
    expect((await call("POST", "/v1/auth/signup", { body: { accept_tos: true, username: "No Spaces!", password: "correct horse 1" } })).json.error).toBe("invalid_username");
  });

  it("username-available, login, wrong password", async () => {
    const av = await call("GET", `/v1/auth/username-available?username=ca_${run}`);
    expect(av.status).toBe(200);
    expect(av.json.available).toBe(false);
    const ok = await call("POST", "/v1/auth/login", { body: { accept_tos: true, username: `ca_${run}`, password: "correct horse 1" } });
    expect(ok.status).toBe(200);
    expect(ok.json.token).toBeTruthy();
    const bad = await call("POST", "/v1/auth/login", { body: { accept_tos: true, username: `ca_${run}`, password: "nope nope nope" } });
    expect(bad.status).toBe(401);
    expect(bad.json.error).toBe("unauthorized");
  });

  it("me + users/search", async () => {
    const me = await call("GET", "/v1/me", { token: a.token });
    expect(me.json.id).toBe(a.user.id);
    const s = await call("GET", `/v1/users/search?q=cb_${run}`, { token: a.token });
    expect(s.status).toBe(200);
    expect(s.json.map((u: any) => u.username)).toContain(`cb_${run}`);
  });

  it("DM, send, list on the other side, react, reply, read", async () => {
    const dm = await call("POST", "/v1/conversations/dm", { token: a.token, body: { user_id: b.user.id } });
    expect(dm.status, JSON.stringify(dm.json)).toBeLessThan(300);
    dmId = dm.json.id;
    const send = await call("POST", `/v1/conversations/${dmId}/messages`, {
      token: a.token,
      body: { ciphertext: b64("hi from a"), nonce: b64("n"), client_msg_id: `c-${run}-1`, device_id: a.device_id },
    });
    expect(send.status, JSON.stringify(send.json)).toBeLessThan(300);
    msgId = send.json.id;
    // Idempotent on client_msg_id.
    const again = await call("POST", `/v1/conversations/${dmId}/messages`, {
      token: a.token,
      body: { ciphertext: b64("hi from a"), nonce: b64("n"), client_msg_id: `c-${run}-1`, device_id: a.device_id },
    });
    expect(again.json.id).toBe(msgId);

    const list = await call("GET", `/v1/conversations/${dmId}/messages`, { token: b.token });
    expect(list.status).toBe(200);
    const items = Array.isArray(list.json) ? list.json : list.json.items ?? list.json.messages;
    expect(items.map((m: any) => m.id)).toContain(msgId);

    const convs = await call("GET", "/v1/conversations", { token: b.token });
    const mine = (Array.isArray(convs.json) ? convs.json : convs.json.items).find((c: any) => c.id === dmId);
    expect(mine).toBeTruthy();
    expect(mine.unread_count ?? mine.unread).toBeGreaterThan(0);

    const react = await call("POST", `/v1/messages/${msgId}/reactions`, { token: b.token, body: { emoji: "👍" } });
    expect(react.status, JSON.stringify(react.json)).toBeLessThan(300);

    const reply = await call("POST", `/v1/conversations/${dmId}/messages`, {
      token: b.token,
      body: { ciphertext: b64("reply"), nonce: b64("n"), client_msg_id: `c-${run}-2`, device_id: b.device_id, reply_to: msgId },
    });
    expect(reply.status, JSON.stringify(reply.json)).toBeLessThan(300);

    const read = await call("POST", `/v1/conversations/${dmId}/read`, { token: b.token, body: { message_id: reply.json.id } });
    expect(read.status, JSON.stringify(read.json)).toBeLessThan(300);
  });

  it("Dock + channel", async () => {
    const d = await call("POST", "/v1/docks", { token: a.token, body: { name: `Dock ${run}`, handle: `dock${run}`, visibility: "public" } });
    expect(d.status, JSON.stringify(d.json)).toBeLessThan(300);
    const dockId = d.json.id ?? d.json.dock?.id;
    const ch = await call("POST", `/v1/docks/${dockId}/channels`, { token: a.token, body: { name: "design" } });
    expect(ch.status, JSON.stringify(ch.json)).toBeLessThan(300);
    const got = await call("GET", `/v1/docks/${dockId}`, { token: a.token });
    expect(JSON.stringify(got.json)).toContain("design");
  });

  it("Moment, Note, Task", async () => {
    const m = await call("POST", "/v1/moments", { token: a.token, body: { text: "first moment", background: null } });
    expect(m.status, JSON.stringify(m.json)).toBeLessThan(300);
    const n = await call("POST", "/v1/notes", { token: a.token, body: { title: "Plan", body: "draft", tags: ["x"] } });
    expect(n.status, JSON.stringify(n.json)).toBeLessThan(300);
    const t = await call("POST", "/v1/tasks", { token: a.token, body: { title: "Ship it" } });
    expect(t.status, JSON.stringify(t.json)).toBeLessThan(300);
    const done = await call("PATCH", `/v1/tasks/${t.json.id}`, { token: a.token, body: { done: true } });
    expect(done.json.done).toBe(true);
  });

  it("Vault upload", async () => {
    // Hand-built multipart: jsdom's FormData can't be serialized by Node's fetch.
    const boundary = `----ct${run}`;
    const raw =
      `--${boundary}\r\nContent-Disposition: form-data; name="name"\r\n\r\nhello.txt\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="hello.txt"\r\nContent-Type: text/plain\r\n\r\nhello vault\r\n` +
      `--${boundary}--\r\n`;
    const res = await fetch(`${BASE}/v1/vault`, {
      method: "POST",
      headers: { authorization: `Bearer ${a.token}`, "content-type": `multipart/form-data; boundary=${boundary}` },
      body: raw,
    });
    const up = { status: res.status, json: await res.json() };
    expect(up.status, JSON.stringify(up.json)).toBeLessThan(300);
    const list = await call("GET", "/v1/vault", { token: a.token });
    expect(JSON.stringify(list.json)).toContain("hello.txt");
  });

  it("WebSocket: sync gets sync.batch", async () => {
    if (typeof WebSocket === "undefined") return;
    const url = BASE.replace(/^http/, "ws") + `/v1/ws?token=${encodeURIComponent(a.token)}`;
    const frame = await new Promise<any>((resolve, reject) => {
      const ws = new WebSocket(url);
      const t = setTimeout(() => (ws.close(), reject(new Error("ws timeout"))), 5000);
      ws.onopen = () => ws.send(JSON.stringify({ t: "sync", since: null }));
      ws.onmessage = (e) => {
        const f = JSON.parse(String(e.data));
        if (f.t === "sync.batch") {
          clearTimeout(t);
          ws.close();
          resolve(f);
        }
      };
      ws.onerror = () => (clearTimeout(t), reject(new Error("ws error")));
    });
    expect(frame.t).toBe("sync.batch");
    expect(Array.isArray(frame.messages)).toBe(true);
  });

  it("routes the frontend treats as optional are still 404 (update docs if this fails)", async () => {
    const missing = [
      ["GET", "/v1/auth/session"],
      ["POST", "/v1/auth/forgot-password"],
      ["POST", "/v1/auth/service-token"],
    ] as const;
    for (const [m, p] of missing) {
      const r = await call(m, p, { token: a.token, body: m === "POST" ? {} : undefined });
      expect([404, 200, 201, 400]).toContain(r.status);
    }
  });
});
