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
- [ ] Publish packages/contracts at semver v1.0:
  - [ ] protobuf
  - [ ] OpenAPI (REST)
  - [ ] AsyncAPI (WebSocket events)
  - [ ] fixtures recorded from real sessions
- [ ] Generate mock server

## Phase 3 - MERCURY INTEGRATION
- [ ] Inspect apps/api auth model
- [ ] Bridge validates Mercury-issued JWT tokens
- [ ] Map users to isolated workspace and chat store
- [ ] Store user AI keys encrypted at rest
- [ ] Add GitHub connection for agentic tasks
- [ ] Add usage metering and per-user limits

## Phase 4 - PRODUCTION
- [ ] Per-user sandboxed workspace
- [ ] Hardening: TLS-ready, rate limits, graceful shutdown, etc.
- [ ] Observability: health, metrics, structured logs
- [ ] Cross-compile targets
- [ ] Dockerfile + docker-compose + .env.example
- [ ] Documentation

## TESTS
- [ ] Unit tests for protocol layer
- [ ] Contract tests against fixtures
- [ ] `go vet` clean
- [ ] E2E smoke test

## Quality Bar
- [ ] `go build ./...` passes
- [ ] `go vet` passes
- [ ] Unit tests for protocol layer added
- [ ] End-to-end smoke test: start bridge, OpenCode chat, stream reply, run one tool
- [ ] Reconnections, backpressure, cancellation, process cleanup hardened

## Current Phase
**Phase 2 - CONTRACTS** - packages/contracts (protobuf, OpenAPI, AsyncAPI, fixtures, mock server)

## Blockers
- Dockerfile / docker-compose are written but UNTESTED (no Docker on this phone); note says so in the files and here. Test on a Docker machine.

## Next Steps
1. Phase 2: packages/contracts (protobuf, OpenAPI, AsyncAPI, fixtures, mock server)
2. Phase 3: Mercury integration (apps/api token endpoint, JWT validation, per-user workspaces, encrypted keys, GitHub connection, usage metering)
3. Phase 4: production hardening + e2e smoke test