# Mercury native: progress

Flutter app for Android, iOS, Windows and macOS lives at the root of `native/`.
The older WebView shells in `native/mobile` (Capacitor) and `native/desktop` (Tauri) are left
untouched and are not part of the Flutter build.

## Status

| Milestone | State |
| --- | --- |
| Step 0 Discovery | done: `docs/API.md` |
| M0 Scaffold | in progress |

## Assumptions

- The Flutter project root is `native/` (so `native/test/fixtures`, `native/PROGRESS.md` match the brief).
- `packages/contracts/openapi.yaml` (84 paths) describes the mock contract and lags the real server
  (no `/v1/rt/*`, `/ai/*`, e2e). Generating a client would need Java and still miss routes, so the
  Dart client is written by hand against `docs/API.md`.
- Production realtime is Supabase Realtime broadcast (server on Vercel), so the native client
  implements both transports, chosen by `POST /v1/rt/session`, exactly like the web.
- The server has no refresh tokens; "token refresh" = revalidate with `GET /v1/auth/session` on
  start and resume, sign out on 401.
- Google sign-in needs a server route that doesn't exist yet. Added `POST /v1/auth/google`
  (Supabase PKCE via the system browser) as a backward-compatible backend addition.
- Report, block, bug report, per-chat notification prefs and the attachment hourly limit also
  have no server routes; added small backward-compatible ones with tests.

## Blockers

- None yet.

## Next

- M0 scaffold and CI.
