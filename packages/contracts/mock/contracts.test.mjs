// Contract tests for @mercury/contracts v1.0.0.
// Zero dependencies — run with: node --test mock/contracts.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (p) => readFile(join(root, p), "utf8");

test("package is semver v1.0", async () => {
  const pkg = JSON.parse(await read("package.json"));
  assert.equal(pkg.version, "1.0.0");
  assert.equal(pkg.name, "@mercury/contracts");
});

test("protobuf schema declares the v1 package and the bridge service", async () => {
  const proto = await read("proto/mercury/ai/v1/bridge.proto");
  assert.match(proto, /package mercury\.ai\.v1;/);
  assert.match(proto, /service MercuryBridge/);
  assert.match(proto, /rpc Stream\(stream ClientMessage\) returns \(stream StreamEvent\)/);
});

test("OpenAPI covers the REST surface", async () => {
  const spec = await read("openapi.yaml");
  for (const path of [
    "/api/health",
    "/api/status",
    "/api/models",
    "/api/conversations",
    "/api/projects",
    "/api/fs/browse",
    "/api/git/status",
    "/api/claude/{path}",
    "/api/opencode/x/{path}",
    "/api/codex/{path}",
  ]) {
    assert.ok(spec.includes(path), `openapi.yaml is missing ${path}`);
  }
  assert.match(spec, /openapi: 3\.1\.0/);
  assert.match(spec, /bridgeToken/);
});

test("AsyncAPI covers the WebSocket events", async () => {
  const spec = await read("asyncapi.yaml");
  for (const name of ["HubStatus", "BridgeState", "BridgeLine", "ClientMessage", "Pong"]) {
    assert.ok(spec.includes(`$ref: "#/components/messages/${name}"`), `missing ${name}`);
  }
  assert.match(spec, /type: \{ const: bridge_line \}/);
  assert.match(spec, /type: \{ const: hub_status \}/);
});

test("every fixture NDJSON line is valid JSON", async () => {
  for (const file of [
    "fixtures/claude/simple-reply.ndjson",
    "fixtures/claude/tool-approval.ndjson",
    "fixtures/ws/session-stream.ndjson",
    "fixtures/codex/app-server.jsonl",
  ]) {
    const lines = (await read(file)).split("\n").filter((l) => l.trim());
    assert.ok(lines.length > 0, `${file} is empty`);
    for (const line of lines) {
      assert.doesNotThrow(() => JSON.parse(line), `${file}: ${line}`);
    }
  }
});

test("mock server serves health publicly and enforces the token", async () => {
  const child = spawn(process.execPath, [join(root, "mock/mock-server.mjs"), "--port", "0"], {
    env: { ...process.env, MERCURY_AI_TOKEN: "test-token" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("mock server did not start")), 5000);
      child.stdout.on("data", (d) => {
        const m = String(d).match(/127\.0\.0\.1:(\d+)/);
        if (m) { clearTimeout(timer); resolve(Number(m[1])); }
      });
      child.on("error", reject);
    });
    // note: --port 0 makes the OS choose; the banner prints the chosen port only
    // if we print it — so retry with a fixed ephemeral port instead.
    const base = `http://127.0.0.1:${port}`;
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const denied = await fetch(`${base}/api/status`);
    assert.equal(denied.status, 401);
    const ok = await fetch(`${base}/api/status`, {
      headers: { authorization: "Bearer test-token" },
    });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.health.status, "ok");
  } finally {
    child.kill("SIGTERM");
  }
});
