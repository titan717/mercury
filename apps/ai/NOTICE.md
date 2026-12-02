# NOTICE

This directory contains a port of the backend ("bridge") of
[AntiGem](https://github.com/Santoshkurmi/antigem) by Santosh Kurmi,
licensed under the **GNU General Public License v3.0** (see `LICENSE`).
Upstream Copyright (C) 2026 Santosh Kurmi.

## What was taken

Source repository: https://github.com/Santoshkurmi/antigem (GPL-3.0)

- `agy_ide_bridge/` (the Go bridge: HTTP/WebSocket server, agent adapters for
  OpenCode, Claude Code and Codex, hub supervision, plugins, skills,
  checkpoints, memory, transcripts, git, file system handlers)
- `proto_generator/` (protobuf/gRPC schema extraction scripts)
- `extensions/google-flow/` (the Google Flow WebView extension)
- parts of `scripts/` (bridge build, chat/project backup and restore)

## Changes made for Mercury

- Renamed: no "AntiGem"/"Secrets" names in identifiers, logs or docs; the Go
  module is `mercury.ai/bridge`; config directory is `~/.mercury_bridge`.
- Environment variables use the `MERCURY_*` prefix
  (`MERCURY_PORT`, `MERCURY_BIND`, `MERCURY_WORKSPACE_DIR`, `MERCURY_TZ_OFFSET`).
- Android-only pieces were dropped or documented as skipped (see
  `PORTING_MAP.md`): the APK build/updater, TelemetryDeck analytics, the
  on-device `localllm` package (LiteRT-LM needs the phone's GPU) and the
  Termux package-relocation tooling (`pkg/relocate` is kept because the
  Linux server build still uses it for .deb rewriting compatibility).
- Additions for multi-user server use: Mercury JWT auth, per-user workspaces,
  encrypted key storage, usage metering (see `docs/PROGRESS.md`).

Per GPL-3.0 section 5, this combined work is distributed under the GPL-3.0
as well; each ported file keeps its upstream copyright header.
