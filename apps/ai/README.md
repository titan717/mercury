# Mercury AI (apps/ai)

The AI backend of Mercury: one Go service ("the bridge") that runs coding
agents — **OpenCode** (default), **Claude Code**, **Codex** — and supervises
the **Antigravity (`agy`) hub**, for Mercury's clients.

It speaks the same HTTP + WebSocket API the AntiGem app speaks
(`/api/...`), with streaming replies (NDJSON / SSE), tool approvals,
questions, subagents, file/git access and per-user workspaces.

> **License:** GPL-3.0. This service is a port of the
> [AntiGem](https://github.com/Santoshkurmi/antigem) bridge.
> See `NOTICE.md` for attribution and `LICENSE` for terms.

## Layout

```
apps/ai/
├── bridge/          # main.go — the server entry point
├── pkg/             # config, security, ws, hub, handlers, opencode, claude,
│                    # codex, plugins, checkpoint, memory, transcript, git, ...
├── proto_generator/ # protobuf/gRPC schema extraction (upstream)
├── extensions/      # bundled WebView extensions (Google Flow)
├── docs/            # PROGRESS.md (porting state)
└── scripts/         # build + backup scripts
```

## Run

```bash
make run            # build + start on 127.0.0.1:1234 (token auto-generated)
MERCURY_AI_TOKEN=... make run
```

Auth: every request needs the bearer token (12 chars, or `MERCURY_AI_TOKEN`);
it is also accepted as the framed header the upstream clients send.

See `bridge/README.md` for the full flag reference, `Makefile` for build and
release targets, and `docs/PROGRESS.md` for what is ported so far.
