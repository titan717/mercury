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
- [ ] Inspect apps/api auth model (username-first accounts)
- [ ] Bridge validates Mercury-issued short-lived tokens (JWT, key from env/JWKS)
- [ ] If apps/api has no token endpoint for the AI service, add a minimal one
- [ ] Map each user to an isolated workspace and chat store
- [ ] Store each user's own AI keys encrypted at rest
- [ ] Add a GitHub connection for agentic tasks (token stored encrypted)
- [ ] Add usage metering and per-user limits

## Phase 4 - PRODUCTION
- [ ] Per-user sandboxed workspace
- [ ] Hardening: TLS-ready, rate limits, graceful shutdown, etc.
- [ ] Observability: health, metrics, structured logs
- [ ] Cross-compile targets
- [ ] Dockerfile + docker-compose + .env.example
- [ ] Documentation

## TESTS
- [x] Unit tests for protocol layer ✅ (Go: checkpoint, claude, handlers, memory, opencode, plugins, relocate)
- [x] Contract tests against fixtures ✅ (packages/contracts/mock/contracts.test.mjs: 6/6 passing)
- [x] `go vet` clean ✅
- [ ] E2E smoke test: start bridge, OpenCode chat, stream reply, run one tool

## Quality Bar
- [x] `go build ./...` passes ✅
- [x] `go vet` passes ✅
- [x] Unit tests for protocol layer added ✅
- [ ] End-to-end smoke test: start bridge, OpenCode chat, stream reply, run one tool
- [ ] Reconnections, backpressure, cancellation, process cleanup hardened

## Current Phase
**Phase 3 - MERCURY INTEGRATION** - JWT validation, per-user workspaces, encrypted keys, GitHub, usage metering

## Blockers
- Dockerfile / docker-compose are written but UNTESTED (no Docker on this phone); note says so in the files and here. Test on a Docker machine.

## Next Steps
1. Phase 3: Mercury integration (apps/api token endpoint, JWT validation, per-user workspaces, encrypted keys, GitHub connection, usage metering)
2. Phase 4: production hardening + e2e smoke test