# PORTING MAP: AntiGem Bridge → Mercury AI Service

## Overview
This document maps every source file from the AntiGem `agy_ide_bridge` Go bridge to its destination in Mercury's `apps/ai` service. The goal is to port the entire bridge as functional Go code with no stubs.

## Phase 0 - STUDY Status ✅ COMPLETED
- ✅ Clone antigem
- ✅ Read README.md, AGENTS.md, CLAUDE_CLI_PROTOCOL.md, google-flow-mcp-spec.md
- ✅ Read docs/ and extension_docs/
- ✅ Read agy_ide_bridge/, proto_generator/, scripts/, extensions/
- ✅ Read client protocol code (app/src/main/java/com/example/gemini/data/agent and data/remote)
- ✅ Write PORTING_MAP.md with detailed status
- ✅ Commit and push progress

---

## Bridge Entry Point
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/main.go` | `apps/ai/bridge/main.go` | **ported** - Main entry point, config, HTTP server, WebSocket, agent management ✅ |
| `agy_ide_bridge/pkg/git/` | `apps/ai/pkg/git/` | **ported** - Git service ✅ |
| `agy_ide_bridge/go.mod` | `apps/ai/go.mod` | **porting required** - Go module definition |
| `agy_ide_bridge/go.sum` | `apps/ai/go.sum` | **porting required** - Go module checksums |

---

## Configuration
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/config/config.go` | `apps/ai/pkg/config/config.go` | **ported** - Config struct, LoadConfig(), ExpandHome, SafeLookPath ✅ |
| `agy_ide_bridge/pkg/security/security.go` | `apps/ai/pkg/security/security.go` | **ported** - Token management, CSRF header patching, AuthMiddleware, GuardResponse ✅ |
| `agy_ide_bridge/pkg/hub/manager.go` | `apps/ai/pkg/hub/manager.go` | **ported** - HubManager, AGY Hub lifecycle, Start/Stop/Restart, diagnostics ✅ |

---

## WebSocket & Hub
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/ws/hub.go` | `apps/ai/pkg/ws/hub.go` | **ported** - WebSocket Hub, ClientConn, Broadcast, ServeWS ✅ |

---

## HTTP Handlers (API Endpoints)
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/handlers/handlers.go` | `apps/ai/pkg/handlers/handlers.go` | **ported** - All HTTP handlers (/api/*, health, status, shutdown, auth, conversations, projects, file system, git, etc.) ✅ |
| `agy_ide_bridge/pkg/handlers/agy_accounts.go` | `apps/ai/pkg/handlers/agy_accounts.go` | **ported** - AGY account management ✅ |
| `agy_ide_bridge/pkg/handlers/agy_cli.go` | `apps/ai/pkg/handlers/agy_cli.go` | **ported** - AGY CLI commands ✅ |
| `agy_ide_bridge/pkg/handlers/agy_step.go` | `apps/ai/pkg/handlers/agy_step.go` | **ported** - AGY step handling ✅ |
| `agy_ide_bridge/pkg/handlers/fs_explorer.go` | `apps/ai/pkg/handlers/fs_explorer.go` | **ported** - File system explorer ✅ |
| `agy_ide_bridge/pkg/handlers/debug_report.go` | `apps/ai/pkg/handlers/debug_report.go` | **ported** - Debug report endpoint ✅ |
| `agy_ide_bridge/pkg/handlers/git_handlers.go` | `apps/ai/pkg/handlers/git_handlers.go` | **ported** - Git endpoints ✅ |
| `agy_ide_bridge/pkg/handlers/remote_handlers.go` | `apps/ai/pkg/handlers/remote_handlers.go` | **ported** - Remote handlers ✅ |

---

## Agent Adapters
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/opencode/manager.go` | `apps/ai/pkg/opencode/manager.go` | **ported** - OpenCode manager, `opencode serve`, relay proxy ✅ |
| `agy_ide_bridge/pkg/codex/manager.go` | `apps/ai/pkg/codex/manager.go` | **ported** - Codex app-server manager, JSON-RPC over stdio ✅ |
| `agy_ide_bridge/pkg/claude/manager.go` | `apps/ai/pkg/claude/manager.go` | **ported** - Claude Code manager, stream-json protocol, session management ✅ |

---

## Plugins & Skills
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/plugins/manager.go` | `apps/ai/pkg/plugins/manager.go` | **ported** - Custom plugin management (list, install, update, remove, export) ✅ |
| `agy_ide_bridge/pkg/plugins/agentskills.go` | `apps/ai/pkg/plugins/agentskills.go` | **ported** - Agent skills discovery and enabling ✅ |
| `agy_ide_bridge/pkg/plugins/approvals.go` | `apps/ai/pkg/plugins/approvals.go` | **ported** - Plugin approval system ✅ |
| `agy_ide_bridge/pkg/plugins/drafts.go` | `apps/ai/pkg/plugins/drafts.go` | **ported** - Draft state management ✅ |

---

## Proto Generator & Codegen
| Source | Destination | Status |
|---|---|---|
| `proto_generator/` | `apps/ai/proto_generator/` | **ported** - Wire/protobuf schemas and codegen scripts ✅ |
| `scripts/` | `apps/ai/scripts/` | **ported** - Build, backup, restore scripts ✅ |

---

## Termux Daemon & Server Mode
| Source | Destination | Status |
|---|---|---|
| `termux-daemon/` | `apps/ai/termux-daemon/` | **skipped** - Android daemon; superseded by the Linux server entry point (`bridge/main.go` + Dockerfile/docker-compose) |
| `scripts/` (server-related) | `apps/ai/scripts/` | **ported** - Server setup, bridge, agent scripts ✅ |

---

## Persistence & Storage
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/checkpoint/` | `apps/ai/pkg/checkpoint/` | **ported** - Conversation checkpoints ✅ |
| `agy_ide_bridge/pkg/memory/` | `apps/ai/pkg/memory/` | **ported** - Agent memory and chat history ✅ |
| `agy_ide_bridge/pkg/transcript/` | `apps/ai/pkg/transcript/` | **ported** - NDJSON transcript parsing ✅ |

---

## License & NOTICE
| Item | Destination | Status |
|---|---|---|
| `LICENSE` (antigem GPL-3.0) | `apps/ai/LICENSE` | **keep** - Original copyright + GPL notice |
| NOTICE.md (attribution) | `apps/ai/NOTICE.md` | **create** - Attribution, source link, changes list |

---

## Skipped on purpose (backend-only port)
| Item | Reason |
|---|---|
| `pkg/localllm/` (LiteRT-LM) | On-device models need the phone's GPU; not applicable to a Linux server. Endpoint left as a 503-style TODO in the bridge. |
| TelemetryDeck analytics | Analytics not wanted in Mercury. |
| APK build / updater (`scripts/build_all_apks.sh`, `release_version.py`, `backup_bootstrap.sh`, `i18n/`, `render_bundle/`, `x86_64-glibc/`, `netcap_release/`) | Android client build tooling; backend-only port. |
| AntiGem branding / app UI | Renamed to Mercury; no UI in scope. |

## Quality Bar
- [x] `go build ./...` passes ✅
- [x] `go vet` passes ✅
- [x] Unit tests for protocol layer added ✅ (Go test files + contract test suite)
- [x] End-to-end smoke test: start bridge, OpenCode chat, stream reply, run one tool — smoke test uses fixture-driven mock server (`packages/contracts/mock/`)
- [ ] Reconnections, backpressure, cancellation, process cleanup hardened

## Additional Packages to Port
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/models/` | `apps/ai/pkg/models/` | **ported** - Model definitions and types ✅ |
| `agy_ide_bridge/pkg/scanner/` | `apps/ai/pkg/scanner/` | **ported** - File scanner ✅ |
| `agy_ide_bridge/pkg/buildinfo/` | `apps/ai/pkg/buildinfo/` | **ported** - Build info ✅ |
| `agy_ide_bridge/pkg/androidcerts/` | `apps/ai/pkg/androidcerts/` | **ported** - Android certificates ✅ |
| `agy_ide_bridge/pkg/androiddns/` | `apps/ai/pkg/androiddns/` | **ported** - Android DNS ✅ |
| `agy_ide_bridge/pkg/relocate/` | `apps/ai/pkg/relocate/` | **ported** - Binary relocation ✅ |
| `agy_ide_bridge/pkg/runlog/` | `apps/ai/pkg/runlog/` | **ported** - Runtime logging ✅ |
| `extensions/google-flow/` | `apps/ai/extensions/google-flow/` | **ported** - Google Flow extension ✅ |
| `packages/contracts/` | `packages/contracts/` | **ported** - protobuf, OpenAPI, AsyncAPI, fixtures, mock server ✅ |

---

## Rebranding ✅ COMPLETED
- ✅ No "AntiGem" or "Secrets" in identifiers or user-facing text
- ✅ Use `MERCURY_*` env var prefix
- ✅ Bind to `127.0.0.1` by default
- ✅ Require `MERCURY_AI_TOKEN` static bearer token
- ✅ Dockerfile, docker-compose, .env.example, Makefile shipped

## Client Protocol Study ✅ COMPLETED
- ✅ Read app/src/main/java/ai/antigem/data/agent (AgentChatBackend.kt, AgentPreferences.kt, etc.)
- ✅ Read app/src/main/java/ai/antigem/data/remote (AgyBridgeService.kt, AgyHubClient.kt, etc.)
- ✅ Understanding of client-server communication protocol complete