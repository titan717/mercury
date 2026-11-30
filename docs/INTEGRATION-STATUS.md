# Integration status

What the frontend expects from the real backend (api.secrets) and where it stands. Each agent
keeps its own section; do not merge them.

## Core integration (backend_integrator, P7)

Checked on 2026-11-30 against `titan717/api.secrets` at `dcea671`, run locally with
`corepack enable && pnpm install && PGLITE_DIR=/tmp/pglite pnpm --filter @secrets/api dev`
(port 8080, embedded PGlite, Redis off). Frontend: `pnpm dev:real` (port 5173).

How to re-run:

- Contract suite: `pnpm test:real` (= `API_REAL=1 vitest run src/api/contract.real.test.ts`,
  `API_URL` overrides the base). Skipped in `pnpm check`. Last run: 10/10 passing.
- Browser walk-through: Playwright, two contexts (two fresh users), 1280px and 375px, dark and light.

### Works end to end

| Flow | Notes |
| --- | --- |
| `GET /health` banner | `{"ok":true,"db":"pglite","redis":"off"}`. With the API down: one line "Can't reach the server" + Retry + Use demo mode. Retry resumes the saved sign-in once the server answers. |
| Signup | 4 steps (name, birthday, username, email + password). Live `username-available`. `username_taken`, `invalid_username`, `weak_password` (min 8) map to one-line messages. |
| Login | Username + password. Wrong password -> 401 `unauthorized` -> "Wrong username or password." |
| Session restore | Reload keeps you signed in: `GET /v1/auth/session` 404s, so the client falls back to the stored bearer token and `GET /v1/me`. 401/403 clears it. |
| Find user + DM | New chat -> search `@username` -> `POST /v1/conversations/dm {user_id}`. |
| Send / receive | Two browsers, live over `/v1/ws?token=` (`msg.send` -> `msg.ack`, other side `msg.new`). REST fallback after the ack timeout. Server dedupes on `client_msg_id` (same id returns the same message). |
| Unread badges | Conversation row count and nav badge update live; opening the chat sends `read`. |
| React, reply | Hover toolbar React / Reply; the other side updates live. |
| Read receipts | Tick ring fills when the peer reads. |
| Dock + channel | Create dock (name, handle, visibility), Manage > Channels > Add, post in `#design`. |
| Moment | Text moment from Moments > New moment; shows under "Your moment". |
| Note | New note, title autosaves (`POST/PATCH /v1/notes`). |
| Task | Quick add on Tasks (`POST /v1/tasks`), toggle done (`PATCH`). |
| Vault | Upload via XHR multipart (`POST /v1/vault`, field `file` + `name`), listed with size. |
| WebSocket | Ping every 25s answered with `pong`; `sync {since}` on connect -> `sync.batch`; offline `msg.send` queue flushes on reconnect; backoff; "Reconnecting..." chip only after a drop. |

### Missing on the backend (frontend degrades, nothing crashes)

All return `404 {"error":"not_found","message":"Route not found"}`. The client records the route
as missing (`src/lib/missing.ts`) and hides the entry or shows "isn't available on this server yet".

| Route | Frontend behaviour |
| --- | --- |
| `GET /v1/auth/session` | Falls back to the stored bearer token. No cookie session exists. |
| `POST /v1/auth/verify-email`, `POST /v1/auth/resend-verification` | Verify screen says email verification isn't available yet. |
| `POST /v1/auth/forgot-password`, `POST /v1/auth/reset-password` | Reset screens say so; "Forgot password?" hides once the route is known missing. |
| `POST /v1/auth/change-password` | Settings > Account row shows "Coming soon" and is disabled. |
| `POST /v1/auth/service-token` | Grace requests go without `x-secrets-token` (the session token is never sent to the AI bridge). |
| `POST /v1/auth/google` | Demo-only chooser; hidden in real mode. |
| `GET /v1/config` | Treated as "all modules on" (the backend does ship moments, notes, tasks, vault). |
| `GET /v1/notifications/*` | See the notifications section below. |

### Backend behaviour the frontend works around

- Signup ignores `email` and `birthday` (sent anyway, so it starts working when the backend stores them).
- Login is username only. In real mode the field is labelled "Username" and an `@` gets
  "Sign in with your username. Email sign-in isn't available on this server yet."
- CORS allows `content-type, authorization, x-secrets-token`; no `x-csrf-token`, no credentials cookie.
- Rate limit: 20 signup/login attempts per IP per minute -> `rate_limited` -> "Too many tries. Wait a minute and try again."

### Not verified here

- Grace AI (`{AI_URL}/v1/chat` SSE): the bridge (ai.secrets) isn't running in this sandbox. The
  client sends `AiChatRequest` with `x-provider-key`, `x-github-token`, and `x-secrets-token` when
  available, and renders `thinking.summary`, `activity`, `usage.update`. Local dev needs
  `SECRETS_AI_CORS_ORIGINS=http://localhost:5173 DISABLE_BRIDGE_AUTH=1`.
- Calls (`POST {VOICE_URL}/v1/rooms {conversation_id, kind}`): voice service not running. A 503
  or `livekit_not_configured` shows "Calls aren't set up on this server"; a network failure
  says the voice service is unreachable. In demo mode, starting a call shows a one-line notice
  instead of hitting the network.

## Notifications (notifications_builder)

Frontend is done and runs fully on the mock (`src/api/mock/router.ts`, `src/api/mock/socket.ts`).
The backend must match `src/api/contract.md` > Notifications:

| Need | Status |
| --- | --- |
| `GET /v1/notifications?before=&limit=` returning `NotificationItem[]` newest first, `before` = item id cursor | Required |
| `GET /v1/notifications/unread-count` returning `{ count, mentions? }` | Required (`mentions` optional; client falls back to counting loaded rows) |
| `POST /v1/notifications/read` with `{ ids? }` (omit = all) returning `{ ok, updated }` | Required |
| `DELETE /v1/notifications/:id` returning `{ ok }` | Required |
| WS server frame `{ t: "notification", notification: NotificationItem }` for every new row | Required for live badge and the ember glow |
| `actor` embedded as a full `User` (avatar, display name) | Required for row avatars |

Until the endpoints exist, the client treats a 404 as "not deployed": empty feed, one muted line
("Notifications aren't available on this server yet."), badge stays at zero, nothing crashes.
Quiet hours are client-side only (device setting); server push (Web Push) is out of scope here.
