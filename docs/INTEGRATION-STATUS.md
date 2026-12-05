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

As of api.secrets `c83979d` (2026-12-05) every route the app calls exists, except the demo-only
`POST /v1/auth/google`, which stays hidden in real mode. Anything a future server lacks still
404s gracefully: `src/lib/missing.ts` records the route and the UI hides the entry.

| Route | Status |
| --- | --- |
| `POST /v1/auth/login` | Sends `identifier` (username, `@username` or email). 423 `locked` after repeated failures shows the server's minutes-left line. |
| `POST /v1/auth/verify-email`, `resend-verification` | Live. Mail goes through Resend when `RESEND_API_KEY` is set; otherwise it is logged and `dev_token` is returned outside production. |
| `POST /v1/auth/forgot-password`, `reset-password` | Live. Reset revokes every session and clears a lockout. |
| `POST /v1/auth/change-password` | Live. Reusing the current password returns `same_password`. |
| `POST /v1/auth/service-token` | Live. Grace also sends the session bearer to `/ai`. |
| `GET/POST/DELETE /v1/friends` | Live, with an `invite` notification to the person you add. |
| `GET /v1/config` | Live: feature flags plus `auth`, `ai.server_keys` and `changelog.latest`. |
| `GET /v1/changelog`, `POST /v1/changelog/seen` | Live. Drives `/changelog` and the ember dot on Changelog and You. |
| `{API_URL}/ai/v1/chat` (SSE), `/confirm`, `/stop`, `/models`, `/ai/health` | Live in api.secrets. `AI_URL` defaults to `${API_URL}/ai`. Keys come from the user per request (`x-provider-key`). |

### Backend behaviour the frontend relies on

- CORS allows `content-type, authorization, x-secrets-token, x-provider-key, x-github-token` and exposes `x-run-id`.
- Rate limits: 20 signup/login attempts per IP per minute, 30 Grace chats per user per minute -> `rate_limited`.

### Not verified here

- Grace against a live provider: the agent loop (reasoning, tool call, approval, tool result, text,
  usage) is verified against a local mock of the OpenAI-compatible stream; the model list is
  verified against OpenRouter.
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
