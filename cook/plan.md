# Cook run: Mercury overhaul (2026-12-05)

Clock: start 08:28 UTC (13:58 IST). Hard end 01:10 UTC Dec 6. Freeze from 00:10 UTC (regression, docs, FINAL.md).
Re-read this file, decisions.md and ROUNDS.md after any context reset.

## Target
One product, Mercury: landing (apps/landing at /welcome/), app (src/), backend (api.secrets/apps/api),
AI bridge connect flow (ai.secrets + /ai), voice (voice.secretsapi + /calls). One visual identity
(docs/MERCURY-APP.md). Real backend is the default path; the mock is a labelled "Try the demo" sandbox.

## Repos and branches
| Repo | Local path | Branch per round |
| --- | --- | --- |
| titan717/mercury | /home/user/workspace/mercury | cook/round-NN |
| titan717/api.secrets | /home/user/workspace/api.secrets | cook/round-NN |
| titan717/ai.secrets | /home/user/workspace/ai.secrets | cook/round-NN |
| titan717/voice.secretsapi | /home/user/workspace/voice.secretsapi | cook/round-NN |

Tooling: `export PATH=$HOME/.local/bin:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0` (pnpm via corepack).
Playwright chromium is cached in ~/.cache/ms-playwright (chromium-1255). No Docker on this box.
Machine: 2 cores, 7 GB. Never run more than one heavy build per agent at a time.

## Workstreams (agents)
- backend: api.secrets apps/api + packages/shared, auth/security/realtime/data, tests, Dockerfile, CI, OpenAPI.
- app: Mercury src/: auth + first run + every route's states, real-backend default, demo sandbox, motion system, copy.
- landing: apps/landing rewrite in the dark identity, live hero, reference board in cook/refs/.
- ai_voice: ai.secrets bridge hardening + "Connect your bridge" in /ai; voice.secretsapi CORS + /calls states.
- critic: zero-context; sees only screenshots, recordings, API transcripts, test output.

## Auth contract v2 (source of truth: api.secrets/packages/shared/src/auth.ts)
All errors: `{ error: code, message }`. Codes are stable snake_case.

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | /v1/auth/signup | { username, email, password } | 201 AuthResult; sets refresh cookie |
| POST | /v1/auth/login | { identifier, password } (username or email) | 200 AuthResult; sets refresh cookie |
| POST | /v1/auth/refresh | (cookie `mercury_rt`) | 200 AuthResult; rotates cookie. Reuse of a rotated token revokes the whole session |
| POST | /v1/auth/logout | (cookie) | 204; clears cookie, revokes session |
| GET | /v1/auth/sessions | | { sessions: DeviceSession[] } (current flagged) |
| DELETE | /v1/auth/sessions/:id | | 204 |
| POST | /v1/auth/sessions/revoke-others | | { revoked: n } |
| GET | /v1/auth/username/:name | | { available, reason?: "taken"\|"reserved"\|"invalid" } |
| POST | /v1/auth/verify | { token } | { ok: true, user } |
| POST | /v1/auth/verify/resend | | 202 { ok: true } (always) |
| POST | /v1/auth/password/forgot | { email } | 202 { ok: true } (always, enumeration-safe) |
| POST | /v1/auth/password/reset | { token, password } | { ok: true } ; revokes all sessions |
| POST | /v1/auth/password/change | { current_password, new_password } | { ok: true } ; revokes other sessions |
| POST | /v1/auth/service-token | | { token, expires_in } (kept for ai.secrets) |

AuthResult = `{ access_token, token_type: "Bearer", expires_in, user: User, session_id }`.
Access JWT: HS256, claims `{ sub, username, did, typ: "access", ver: 2, iat, exp }`, 15 min.
`did` = session (device) id. Compatible with voice.secretsapi (it reads sub, username, did).
Refresh: opaque 32-byte random, stored hashed (sha256), 30-day sliding, cookie `mercury_rt`,
HttpOnly, Path=/v1/auth, Secure + SameSite=None in production (cross-site Vercel to Render),
SameSite=Lax in dev. Refresh/logout require an allowed Origin (CSRF) when Origin is present.
Rate limits: per IP and per account (identifier) on login/signup/forgot/reset/verify; 429 with retry-after.
Login failure message is always "Wrong username, email or password." (no enumeration).
Signup is enumeration-safe (decision D07): POST /v1/auth/signup returns 202 `{ ok: true, next: "verify_email" }`
for a new account AND for an email already in use (the existing owner gets a "someone tried to sign up"
email instead). Username collisions return 409 `username_taken` (usernames are public; live check exists).
The verify link (single-use, 24 h) signs the person in: POST /v1/auth/verify returns AuthResult + cookie.
Unverified accounts may sign in with their password; the app shows a quiet verify banner.

Mercury client: access token in memory only; on boot call /v1/auth/refresh; on 401 refresh once, then sign out.
WebSocket: `GET /v1/ws` then first frame `{ t: "auth", token }` within 5 s (no token in URL);
legacy `?token=` accepted only outside production.

## Rounds
See ROUNDS.md. Each round: agents work, commit to cook/round-NN, run gates, the critic scores from
artifacts only, the ledger records min(prev + 0.3, critic).
