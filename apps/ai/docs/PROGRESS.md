# Mercury AI Service Porting Progress

## Phase 0 - STUDY (no code yet)
- [x] Clone antigem
- [x] Read README.md
- [x] Read AGENTS.md
- [x] Read CLAUDE_CLI_PROTOCOL.md
- [x] Read google-flow-mcp-spec.md
- [x] Read docs/ and extension_docs/
- [x] Read agy_ide_bridge/, proto_generator/, termux-daemon/, scripts/, extensions/
- [x] Read client protocol code (app/src/main/java/com/example/gemini/data/agent and data/remote)
- [x] Write PORTING_MAP.md
- [x] Commit and push progress

## Phase 1 - FULL PORT (everything, nothing stubbed)
- [x] Port Go bridge: WebSocket + gRPC hub, sessions and chats, NDJSON stream-json relay, file sync, PTY
- [x] Port proto_generator and scripts
- [x] Port termux-daemon pieces → superseded by Linux server entry point (bridge/main.go + Docker)
- [x] Port extensions: plugins, skills, mini apps, MCP servers
- [x] Port agent adapters behind one registry
- [x] Port all client protocol features
- [x] Get compiling and running (`go build` / `go vet` / `go test` green)
- [x] Branding sweep: antigem → Mercury in code, scripts, logs; MERCURY_* env vars
- [x] LICENSE (GPL-3.0 upstream) + NOTICE.md + README.md + bridge/README.md (GPL notice)
- [x] Makefile (build/run/test/vet/proto/release + cross-compile) — Dockerfile, docker-compose, .env.example
- [ ] localllm: SKIPPED (on-device LiteRT-LM needs the phone's GPU; documented in PORTING_MAP)

## Phase 2 - CONTRACTS
- [x] Publish packages/contracts at semver v1.0:
  - [x] protobuf (`proto/mercury/ai/v1/bridge.proto`)
  - [x] OpenAPI 3.1 (`openapi.yaml`)
  - [x] AsyncAPI 2.6 (`asyncapi.yaml`)
  - [x] fixtures recorded from real sessions (`fixtures/claude/*`, `fixtures/opencode/*`, `fixtures/codex/*`, `fixtures/ws/*`, `fixtures/http/*`)
  - [x] Mock server (`mock/mock-server.mjs`) with contract tests (`node --test`, 6/6 passing)

## Phase 3 - MERCURY INTEGRATION
- [x] Inspect apps/api auth model (username-first accounts) ✅
- [x] Bridge validates Mercury-issued short-lived tokens (JWT via JWKS, plus static bridge token fallback) ✅
- [x] apps/api token endpoint at `/api/v1/tokens/ai` (RS256, 15-min TTL) + JWKS at `/api/v1/jwks` ✅
- [x] Per-user isolated workspaces (`pkg/workspace`: SHA-256 hashed dirs under `~/.mercury/workspaces/`) ✅
- [x] Encrypted-at-rest AI key storage (`pkg/keystore`: AES-256-GCM, keyed by `MERCURY_KEYSTORE_SECRET`) ✅
- [x] GitHub token stored alongside other provider keys in keystore ✅
- [x] Usage metering + per-user limits (`pkg/metering`: SQLite-backed requests/hour, tokens/hour, tokens/day) ✅

## Phase 4 - PRODUCTION
- [x] Per-user sandboxed workspace (workspace isolation via `pkg/workspace`) ✅
- [ ] Hardening: TLS-ready, rate limits, request-size limits, graceful shutdown, process cleanup, reconnect/resume, backpressure, cancellation
- [ ] Observability: health endpoint enhanced, structured JSON logs with secret redaction, Prometheus metrics
- [ ] Cross-compile targets: linux/amd64, linux/arm64 first; then darwin, windows (ConPTY), android/arm64
- [x] Makefile with build/run/test/proto/release targets ✅
- [x] Dockerfile + docker-compose + .env.example ✅ (UNTESTED on this phone — needs Docker machine)
- [ ] Documentation: RUNBOOK, API usage guide, ENV reference

## TESTS
- [x] Unit tests for protocol layer ✅ (Go: checkpoint, claude, handlers, memory, opencode, plugins, relocate)
- [x] Contract tests against fixtures ✅ (packages/contracts/mock/contracts.test.mjs: 6/6 passing)
- [x] `go vet` clean ✅
- [ ] E2E smoke test: start bridge → open chat with OpenCode → stream a reply → run a tool → confirm an approval

## Quality Bar
- [x] `go build ./...` passes ✅
- [x] `go vet` passes ✅
- [x] Unit tests for protocol layer added ✅
- [ ] End-to-end smoke test: start bridge, OpenCode chat, stream reply, run one tool
- [ ] Reconnections, backpressure, cancellation, process cleanup hardened

## Current Phase
**Phase 4 - PRODUCTION** - Hardening, observability, cross-compile, E2E smoke test

## Blockers
- Dockerfile / docker-compose are written but UNTESTED (no Docker on this phone). Test on a Docker machine.
- E2E smoke test requires agent CLIs (opencode, claude, codex) installed on the host.

## Next Steps
1. Phase 4: graceful shutdown, structured logging, rate limiting, E2E smoke test
2. Update PORTING_MAP.md final status
3. Final push and report

</ARG>