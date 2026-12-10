# Mercury API map (for the native apps)

Written from the code in `titan717/api.secrets` (`apps/api/src`) and the web client in
`titan717/mercury` (`src/`) on 10 Dec 2026. Production base URL: `https://secretsapi.vercel.app`
(the web app proxies it under `/api`). `GET /health` reports
`{ok, db, redis, auth: "supabase"|"local", realtime: "supabase"|"ws", host}`; production is
`auth: supabase, realtime: supabase, host: vercel`.

## Conventions

- JSON bodies; errors are `{ "error": <code>, "message": <human text> }` with a 4xx/5xx status.
- `429` comes with a `Retry-After` header (seconds). Codes seen: `rate_limited`.
- `401` means the session is gone (revoked or expired). Native clients sign out locally.
- `423 locked` after too many wrong passwords.
- `413 too_large`, `415 unsupported_type` from uploads.
- CORS is irrelevant for native. The CSRF hook only applies to cookie-only requests, so native
  requests carrying `Authorization: Bearer` skip it.

## Auth

Session tokens are HS256 JWTs bound to a device row (`sessions.device_id`), TTL `JWT_TTL`
(server config). There is **no refresh token**: "refresh" for native means re-validating with
`GET /v1/auth/session` on start/resume and signing out on 401. Bearer clients get the token in
the response body (`session: "bearer"`) because they don't ask for a cookie.

| Route | Body / query | Response |
| --- | --- | --- |
| `POST /v1/auth/signup` | `{username, password, email?, display_name?, birthday? (YYYY-MM-DD, 13+), accept_tos: true, tos_version?}` | `201 Session` (+ `dev_token` when the server exposes dev tokens) |
| `POST /v1/auth/login` | `{identifier, password}` (identifier = username or email) | `Session` |
| `POST /v1/auth/logout` | `{}` | `{ok}` (revokes this device) |
| `GET /v1/auth/session` | — | `{user, device_id, token, session}` |
| `GET /v1/auth/username-available?username=` | | `{available}` |
| `GET /v1/auth/email-available?email=` | | `{available}` |
| `POST /v1/auth/resend-verification` | `{}` | `{ok, already?}` (rate limited, 400 `no_email`) |
| `POST /v1/auth/verify-email` | `{token}` | `{ok, verified}` |
| `POST /v1/auth/forgot-password` | `{email}` | `{ok}` |
| `POST /v1/auth/reset-password` | `{token, password}` | `{ok, revoked_all}` |
| `POST /v1/auth/change-password` | `{current_password, new_password}` | `{ok}` |
| `GET /v1/auth/sessions` / `DELETE /v1/auth/sessions/:deviceId` | | device list / revoke |
| `POST /v1/auth/google` (**native addition**, see below) | `{access_token}` (Supabase access token from the Google provider) | `Session` |

`Session = {token, user: User, device_id, session: "bearer"}`.

Verification email links point at `${APP_URL}/verify?token=…`. Native handles the
`mercury://verify?token=` and `https://<app>/verify?token=` deep links, and also lets the user
paste the code.

Rate limits (in-memory per instance, `lib/rate.ts`): auth routes 20/min per IP, messages 30/10 s
per user, AI per user.

### Google sign-in (no WebView)

`api.secrets` had no Google route (the web button is a mock-mode stand-in). Native flow:
1. App opens the system browser at
   `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=<redirect>&code_challenge=<S256>&code_challenge_method=s256`.
   Redirect is `mercury://auth-callback` on mobile and `http://127.0.0.1:<port>/auth-callback`
   (loopback listener) on desktop.
2. App exchanges `?code=` at `${SUPABASE_URL}/auth/v1/token?grant_type=pkce` with
   `{auth_code, code_verifier}` and the anon key.
3. App calls `POST /v1/auth/google {access_token}`. The server verifies the token with Supabase
   (`/auth/v1/user`), requires a verified Google email, links to an existing Mercury account with
   that verified email or creates one, and returns a normal device session.

`SUPABASE_URL` and the anon key come from `GET /v1/config` → `auth.google` (added) so nothing is
hard-coded. When absent the Google button is hidden.

## Users and profile

`GET /v1/me`, `PATCH /v1/me {display_name, about, avatar_url, banner, accent, status, profile_visibility}`,
`DELETE /v1/me {password}`, `POST /v1/me/export`, `GET /v1/users/search?q=`,
`GET /v1/users/:username` (also accepts an id), `GET /v1/presence`.

`User = {id, username, display_name, about, avatar_url, accent, banner?, status?, profile_visibility?, email?, email_verified?, official?, created_at}`.

## Conversations and messages

| Route | Notes |
| --- | --- |
| `GET /v1/conversations` | `Conversation[]` with `members`, `last_message`, `unread_count` |
| `POST /v1/conversations/dm {user_id}` | get or create a DM |
| `POST /v1/conversations/group {title, member_ids}` | |
| `GET/PATCH /v1/conversations/:id` | |
| `POST /v1/conversations/:id/read {message_id}` | |
| `GET /v1/conversations/:id/messages?before=<messageId>&limit=1..100` | newest first, default 50 |
| `POST /v1/conversations/:id/messages {ciphertext, nonce, client_msg_id, device_id}` | REST send; idempotent on `(sender_id, client_msg_id)`; 201 created / 200 duplicate |
| `GET /v1/conversations/:id/search?q=` / `GET /v1/conversations/:id/pins` | |
| `GET/PATCH/DELETE /v1/messages/:id` | edit / delete own messages |
| `POST /v1/messages/:id/reactions {emoji}` / `DELETE /v1/messages/:id/reactions/:emoji` | returns `MessageView` |
| `POST/DELETE /v1/messages/:id/pin` | |

`Conversation = {id, kind: "dm"|"group"|"channel", title, avatar_url, dock_id, members: User[], last_message, unread_count, created_at}`.
`MessageView = {id, conversation_id, sender_id, device_id, ciphertext, nonce, created_at, client_msg_id, reactions: [{emoji, user_ids}], edited_at?, deleted?, pinned?}`.

Limits: text ≤ `MAX_TEXT`, ≤ 10 attachments per message, encrypted messages may not carry
plaintext `text`/`attachments`.

### Message body (v1 envelope)

`ciphertext` is always a JSON string. Plain body:
`{"text": "...", "reply_to": null|"<id>", "attachments": [Attachment], "kind": "text"}`.

Encrypted body (DMs and groups where every member has a published key) — must start with the
literal prefix `{"kind":"e2e"`:

```json
{"kind":"e2e","reply_to":null,"mentions":["<userId>"],"e2e":{
  "v":1,"sk":"<sender keyId>","iv":"<b64url 12B>","ct":"<b64url AES-GCM(inner JSON)>",
  "keys":{"<memberUserId>":{"k":"<member keyId>","iv":"<b64url 12B>","w":"<b64url AES-GCM(raw 32B message key)>"}}}}
```

- Identity: one P-256 ECDH key per account. `public_key` = base64url (no padding) SPKI DER.
  `key_id` = first 16 bytes of SHA-256(SPKI) as lowercase hex (32 chars).
- Inner plaintext = `JSON.stringify({text, attachments, kind: "text"})` (undefined fields omitted).
- Message key: random AES-256-GCM key, 12-byte IV, 16-byte tag appended (WebCrypto layout).
- Wrap key per member: `ECDH(my priv, their pub)` → 32-byte x-coordinate →
  HKDF-SHA-256(salt = UTF-8 of `[myKeyId, theirKeyId].sort().join(":")`, info = `"mercury-e2e-v1"`, 32 bytes)
  → AES-256-GCM key. The message key's raw 32 bytes are AES-GCM encrypted under it (`wrapKey("raw")`).
  The sender wraps for every member including themselves.
- Backup of the private key: `{v:1, kdf:"pbkdf2-sha256", iter:600000, salt:b64u(16B), iv:b64u(12B), ct:b64u(AES-GCM(PKCS#8 DER))}`,
  key = PBKDF2-HMAC-SHA-256(password, salt, iter, 32 bytes).
- Safety code: SHA-256 of `[a,b].sort().join("|")` (SPKIs), six groups of 5 digits.

Key routes: `GET /v1/keys?user_ids=a,b` → `{keys:[{user_id,key_id,public_key,updated_at}]}`;
`GET /v1/me/e2e` → `{key_id, public_key, backup}` or 404; `PUT /v1/me/e2e {public_key, key_id, backup, replace?, password?}`
(409 `key_exists` without replace); `PATCH /v1/me/e2e {key_id, backup}`.
Accounts with no password (Google-only) can't unwrap a backup: the app shows "Set up encryption"
and sends plain bodies only where the web would (never invents a new scheme).

## Attachments

`POST /v1/attachments` multipart field `file`; images only (PNG, JPEG, GIF, WebP, AVIF), ≤ 8 MB
(`413 too_large`, `415 unsupported_type`). Returns `Attachment = {id, url: "/v1/attachments/:id", mime, size, width?, height?, name?}`.
`GET /v1/attachments/:id` is public by unguessable id. The 5-per-hour limit (plan #30) is enforced
by the server as `429 attachment_limit` with `Retry-After` (native addition); the app also counts
locally and shows the cap before uploading.

## Docks

`GET /v1/docks?mine=1`, `GET /v1/docks/discover?q=`, `POST /v1/docks {name, handle, description?, visibility}`,
`GET/PATCH/DELETE /v1/docks/:id`, `GET /v1/docks/by-handle/:handle`, `POST /v1/docks/:id/join {invite_code?}`,
`POST /v1/docks/join-by-code`, `POST /v1/docks/:id/leave`, `POST /v1/docks/:id/invite`,
`GET /v1/docks/:id/members`, `PATCH/DELETE /v1/docks/:id/members/:userId {role}`,
channel CRUD under `/v1/docks/:id/channels`.
`Dock = {id, name, handle, description, icon_url, visibility: "public"|"private", owner_id, member_count, my_role, channels: [{id, dock_id, name, topic, position}], created_at}`.
A channel's id is also its conversation id (`kind: "channel"`). Public docks are **not** E2EE.

## Realtime

Ask first: `POST /v1/rt/session` → `{mode:"ws"}` or
`{mode:"supabase", url, key, topic, device_id, hello_every_s}`.

**ws mode**: `wss://<api>/v1/ws?token=<token>`. JSON frames `{t: ...}`. Server pings every 25 s,
client answers `{t:"pong"}`. On connect: `ready`, presence snapshot; client sends
`{t:"sync", since:<newest created_at or null>}` → `sync.batch`.

**supabase mode (production)**: Phoenix channel over
`wss://<ref>.supabase.co/realtime/v1/websocket?apikey=<key>&vsn=1.0.0`, join topic
`realtime:<topic>` with `{config:{broadcast:{self:false,ack:false},presence:{key:""},private:false}}`,
heartbeat `{topic:"phoenix",event:"heartbeat"}` every 25 s. Server frames arrive as
`event:"broadcast"` with `payload.payload = {f: ServerFrame, x?: deviceIdToSkip}`. Client frames go
to `POST /v1/rt/frame` (reply frames in `{frames}`); `POST /v1/rt/hello` every `hello_every_s`
returns `ready` + presence; `POST /v1/rt/bye` on close.

Client frames: `pong`, `sync{since}`, `msg.send{conversation_id, client_msg_id, device_id, ciphertext, nonce}`,
`typing{conversation_id}`, `read{conversation_id, message_id}`, `react{message_id, emoji, on}`.

Server frames: `ping`, `ready{user_id}`, `sync.batch{messages}`, `msg.ack{client_msg_id, message}`,
`msg.new{message}`, `msg.update{message}`, `typing`, `read`, `conversation.upsert{conversation}`,
`conversation.remove{conversation_id}`, `dock.upsert{dock}`, `presence{user_id, online, last_seen}`,
`user.update{user}`, `notification{notification}`, `friends.changed`, `keys.changed{user_id, key_id}`,
`error{message, client_msg_id?}`.

## Notifications

`GET /v1/notifications`, `GET /v1/notifications/unread-count`, `POST /v1/notifications/read`,
`DELETE /v1/notifications/:id`. Native additions: `POST /v1/devices/push {token, platform}`,
`DELETE /v1/devices/push {token}`, `GET/PUT /v1/me/chat-prefs` (`{conversation_id, mode: "all"|"mentions"|"mute"}`).

## AI

`GET /ai/v1/models?provider=openrouter|gemini` (`x-provider-key` optional for OpenRouter) → `{models:[{id,name}]}`.
`POST /ai/v1/chat` SSE (`data: <AiStreamEvent>\n\n`, `: beat` keep-alives) with body
`{provider, model, effort:{level:"instant"|"low"|"medium"|"high"|"ultra"}, messages:[{role, content}], agent_mode, tools_enabled:{github, secrets}, auto_approve}`.
Events: `run{run_id}`, `text{delta}`, `reasoning{delta}`, `step{step,max_steps}`, `tool_call`, `tool_result`,
`confirm_required`, `client_tool`, `done{reason}`, `error{message}`, `thinking.summary`, `activity`, `usage.update`.
`POST /ai/v1/chat/:runId/stop`. The user's own key goes in `x-provider-key` per request and is never stored.
Effort → steps: instant 2, low 4, medium 10, high 20, ultra 40. AI chats are **not** E2EE.

## Meta

`GET /v1/config` → `{features, auth:{email_login, password_reset, mail, google?}, ai:{server_keys}, changelog}`.
Native additions (implemented in api.secrets `modules/native`, migration `019_native_apps`):
`auth.google = {enabled, provider:"supabase", supabase_url, anon_key} | null` and `push = {fcm: bool}`.
`GET /v1/app/version?platform=android|ios|windows|macos` →
`{platform, latest_version, minimum_version, download_url, release_notes_url}` from env
`APP_LATEST_VERSION[_<PLATFORM>]`, `APP_MIN_VERSION[_<PLATFORM>]`, `APP_DOWNLOAD_URL[_<PLATFORM>]`.

## Safety (native additions)

- `POST /v1/reports {target_kind: "user"|"message"|"dock"|"conversation", target_id, reason, details?}` → `201 {id}` (10/hour).
- `POST /v1/blocks {user_id}`, `DELETE /v1/blocks/:userId`, `GET /v1/blocks` → `{blocks:[{user, blocked_at}]}`.
  A block stops DM sends both ways (`403 blocked`) and suppresses pushes from the blocked user.
- `POST /v1/bug-reports {description, app_version?, platform?, os_version?, device?, log?: string[], screenshot_id?}` → `201 {id}` (5/hour).
  `screenshot_id` is an attachment uploaded by the same user. Never include message content.
- `POST /v1/auth/google {access_token}` → Session (`201` when the account was created). Links by
  `supabase_id`, then by verified email; new accounts get a username from the email and no password.
- Push: FCM HTTP v1 when `FCM_SERVICE_ACCOUNT` (JSON or base64) is set. Honors `chat_prefs`
  (`mute` = nothing, `mentions` = mentions only) and blocks. E2EE messages push "New message".
- Uploads: `ATTACHMENTS_PER_HOUR` (default 5, `0` = unlimited) → `429 attachment_limit` + `Retry-After`.
