# PORTING MAP: AntiGem Bridge → Mercury AI Service

## Overview
This document maps every source file from the AntiGem `agy_ide_bridge` Go bridge to its destination in Mercury's `apps/ai` service. The goal is to port the entire bridge as functional Go code with no stubs.

---

## Bridge Entry Point
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/main.go` | `apps/ai/bridge/main.go` | **porting required** - Main entry point, config, HTTP server, WebSocket, agent management |
| `agy_ide_bridge/go.mod` | `apps/ai/go.mod` | **porting required** - Go module definition |
| `agy_ide_bridge/go.sum` | `apps/ai/go.sum` | **porting required** - Go module checksums |

---

## Configuration
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/config/config.go` | `apps/ai/pkg/config/config.go` | **porting required** - Config struct, LoadConfig(), ExpandHome, SafeLookPath |
| `agy_ide_bridge/pkg/security/security.go` | `apps/ai/pkg/security/security.go` | **porting required** - Token management, CSRF header patching, AuthMiddleware, GuardResponse |
| `agy_ide_bridge/pkg/hub/manager.go` | `apps/ai/pkg/hub/manager.go` | **porting required** - HubManager, AGY Hub lifecycle, Start/Stop/Restart, diagnostics |

---

## WebSocket & Hub
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/ws/hub.go` | `apps/ai/pkg/ws/hub.go` | **porting required** - WebSocket Hub, ClientConn, Broadcast, ServeWS |

---

## HTTP Handlers (API Endpoints)
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/handlers/handlers.go` | `apps/ai/pkg/handlers/handlers.go` | **porting required** - All HTTP handlers (/api/*, health, status, shutdown, auth, conversations, projects, file system, git, etc.) |
| `agy_ide_bridge/pkg/handlers/agy_accounts.go` | `apps/ai/pkg/handlers/agy_accounts.go` | **porting required** - AGY account management |
| `agy_ide_bridge/pkg/handlers/agy_cli.go` | `apps/ai/pkg/handlers/agy_cli.go` | **porting required** - AGY CLI commands |
| `agy_ide_bridge/pkg/handlers/agy_step.go` | `apps/ai/pkg/handlers/agy_step.go` | **porting required** - AGY step handling |
| `agy_ide_bridge/pkg/handlers/fs_explorer.go` | `apps/ai/pkg/handlers/fs_explorer.go` | **porting required** - File system explorer |
| `agy_ide_bridge/pkg/handlers/debug_report.go` | `apps/ai/pkg/handlers/debug_report.go` | **porting required** - Debug report endpoint |
| `agy_ide_bridge/pkg/handlers/git_handlers.go` | `apps/ai/pkg/handlers/git_handlers.go` | **porting required** - Git endpoints |
| `agy_ide_bridge/pkg/handlers/remote_handlers.go` | `apps/ai/pkg/handlers/remote_handlers.go` | **porting required** - Remote handlers |

---

## Agent Adapters
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/opencode/manager.go` | `apps/ai/pkg/opencode/manager.go` | **porting required** - OpenCode manager, `opencode serve`, relay proxy |
| `agy_ide_bridge/pkg/codex/manager.go` | `apps/ai/pkg/codex/manager.go` | **porting required** - Codex app-server manager, JSON-RPC over stdio |
| `agy_ide_bridge/pkg/claude/manager.go` | `apps/ai/pkg/claude/manager.go` | **porting required** - Claude Code manager, stream-json protocol, session management |

---

## Plugins & Skills
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/plugins/manager.go` | `apps/ai/pkg/plugins/manager.go` | **porting required** - Custom plugin management (list, install, update, remove, export) |
| `agy_ide_bridge/pkg/plugins/agentskills.go` | `apps/ai/pkg/plugins/agentskills.go` | **porting required** - Agent skills discovery and enabling |
| `agy_ide_bridge/pkg/plugins/approvals.go` | `apps/ai/pkg/plugins/approvals.go` | **porting required** - Plugin approval system |
| `agy_ide_bridge/pkg/plugins/drafts.go` | `apps/ai/pkg/plugins/drafts.go` | **porting required** - Draft state management |

---

## Proto Generator & Codegen
| Source | Destination | Status |
|---|---|---|
| `proto_generator/` | `apps/ai/proto_generator/` | **porting required** - Wire/protobuf schemas and codegen scripts |
| `scripts/` | `apps/ai/scripts/` | **porting required** - Build, backup, restore scripts |

---

## Termux Daemon & Server Mode
| Source | Destination | Status |
|---|---|---|
| `termux-daemon/` | `apps/ai/termux-daemon/` | **porting required** - Server mode, Linux/Docker port, Android-only documentation |
| `scripts/` (server-related) | `apps/ai/scripts/` | **porting required** - Server setup, bridge, agent scripts |

---

## Persistence & Storage
| Source | Destination | Status |
|---|---|---|
| `agy_ide_bridge/pkg/checkpoint/` | `apps/ai/pkg/checkpoint/` | **porting required** - Conversation checkpoints |
| `agy_ide_bridge/pkg/memory/` | `apps/ai/pkg/memory/` | **porting required** - Agent memory and chat history |
| `agy_ide_bridge/pkg/transcript/` | `apps/ai/pkg/transcript/` | **porting required** - NDJSON transcript parsing |

---

## License & NOTICE
| Item | Destination | Status |
|---|---|---|
| `LICENSE` (antigem GPL-3.0) | `apps/ai/LICENSE` | **keep** - Original copyright + GPL notice |
| NOTICE.md (attribution) | `apps/ai/NOTICE.md` | **create** - Attribution, source link, changes list |

---

## Quality Bar
- [ ] `go build ./...` passes
- [ ] `go vet` passes
- [ ] Unit tests for protocol layer added
- [ ] End-to-end smoke test: start bridge, OpenCode chat, stream reply, run one tool
- [ ] Reconnections, backpressure, cancellation, process cleanup hardened

---

## Rebranding
- No "AntiGem" or "Secrets" in identifiers or user-facing text
- Use `MERCURY_*` env var prefix
- Bind to `127.0.0.1` by default
- Require `MERCURY_AI_TOKEN` static bearer token
- Dockerfile, docker-compose, .env.example, Makefile shipped