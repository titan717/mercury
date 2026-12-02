# Mercury AI bridge

The Go HTTP + WebSocket server that Mercury's clients talk to. It serves the
`/api/*` REST endpoints, the WebSocket event hub, and manages the agent
processes (OpenCode `opencode serve`, one `claude` process per chat, one
`codex app-server`, and the Antigravity `agy --hub`).

```
go build -o mercury-bridge ./bridge
./mercury-bridge --port 1234 --bind 127.0.0.1 --hub-port 1235
```

**Flags:** `--port/-p`, `--bind`, `--hub-port`, `--dir/-d` (workspace),
`--token/-t` (12-char security token; default read from
`~/.mercury_bridge/csrf_token.txt`, or generated), `--show-token`,
`--no-proxy-headers`, `--no-hub`, `--no-claude`, `--no-opencode`,
`--no-codex`, `--claude-bin`, `--opencode-bin`, `--codex-bin`, `--tz`,
`--tz-offset`, `--unpatch`.

**Environment:** `MERCURY_PORT`, `MERCURY_BIND`, `MERCURY_WORKSPACE_DIR`,
`MERCURY_TZ_OFFSET` (generic `PORT`/`BIND`/`WORKSPACE_DIR`/`TZ_OFFSET` are
read as fallbacks), plus `MERCURY_AI_TOKEN` for deployments.

Security model: bind to loopback by default; every API request must carry the
token (bearer or framed header); no proxy-header trust unless enabled.

---

*This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. It is a port of the AntiGem bridge — see `../NOTICE.md` for
attribution. This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
or FITNESS FOR A PARTICULAR PURPOSE. See `../LICENSE` for details.*
