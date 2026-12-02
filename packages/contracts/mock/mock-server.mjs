#!/usr/bin/env node
// Mercury AI — fixture-driven mock server for the v1 contracts.
//
// Zero dependencies. Serves the REST fixtures from openapi.yaml, replays the
// recorded Claude Code stream as NDJSON and the OpenCode stream as SSE.
// The real bridge lives in apps/ai; this server exists so Mercury clients
// (and contract tests) can be built without an agent installed.
//
//   MERCURY_AI_TOKEN=dev-token node mock/mock-server.mjs [--port 4310]

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = join(here, "..");
const TOKEN = process.env.MERCURY_AI_TOKEN || "dev-token";
const portArg = process.argv.indexOf("--port");
const PORT = portArg > -1 ? Number(process.argv[portArg + 1]) : 4310;

if (process.argv.includes("--help")) {
  console.log(`Mercury AI mock server

  MERCURY_AI_TOKEN=dev-token node mock/mock-server.mjs [--port 4310]

  Auth: Authorization: Bearer <MERCURY_AI_TOKEN> (default: dev-token)
  Routes:
    GET  /api/*                    from fixtures/http/responses.json
    GET  /api/claude/sessions/:id/stream   NDJSON replay (fixtures/ws/session-stream.ndjson)
    GET  /api/opencode/x/event            SSE replay (fixtures/opencode/sse.txt)
    POST /api/abort               { ok: true }`);
  process.exit(0);
}

const httpFixtures = JSON.parse(
  await readFile(join(contracts, "fixtures/http/responses.json"), "utf8"),
);
const sessionStream = await readFile(
  join(contracts, "fixtures/ws/session-stream.ndjson"),
  "utf8",
);
const opencodeSse = await readFile(
  join(contracts, "fixtures/opencode/sse.txt"),
  "utf8",
);

function authorized(req) {
  const h = req.headers.authorization || "";
  return h === `Bearer ${TOKEN}`;
}

function send(res, status, body, type = "application/json") {
  const payload = type === "application/json" ? JSON.stringify(body) : String(body);
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
  });
  res.end(payload);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/health") {
    // health is public, like the real bridge probe
    return send(res, 200, httpFixtures["GET /api/health"].body);
  }

  if (!authorized(req)) {
    return send(res, 401, { success: false, error: "unauthorized" });
  }

  if (url.pathname.match(/^\/api\/claude\/sessions\/[^/]+\/stream$/)) {
    res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
    // replay line by line, like a live session
    for (const line of sessionStream.split("\n")) {
      if (line.trim()) res.write(line + "\n");
    }
    return res.end();
  }

  if (url.pathname === "/api/opencode/x/event") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    return res.end(opencodeSse);
  }

  if (req.method === "POST" && url.pathname === "/api/abort") {
    return send(res, 200, { ok: true });
  }
  if (req.method === "POST" && url.pathname === "/api/shutdown") {
    return send(res, 200, { ok: true });
  }
  if (req.method === "POST" && url.pathname === "/api/projects/add") {
    return send(res, 200, { ok: true });
  }

  const fixture =
    httpFixtures[`${req.method} ${url.pathname}`] ||
    httpFixtures[`GET ${url.pathname}`];
  if (fixture) return send(res, fixture.status, fixture.body);

  send(res, 404, { success: false, error: "not found in fixtures", path: url.pathname });
});

server.listen(PORT, "127.0.0.1", () => {
  const addr = server.address();
  const realPort = addr ? addr.port : PORT;
  console.log(`Mercury AI mock server on http://127.0.0.1:${realPort} (token: ${TOKEN === "dev-token" ? "dev-token (default)" : "from env"})`);
});

