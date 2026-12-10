# Mercury native: progress

Flutter app for Android, iOS, Windows and macOS lives at the root of `native/`.
The older WebView shells in `native/mobile` (Capacitor) and `native/desktop` (Tauri) are left
untouched and are not part of the Flutter build.

## Status

| Milestone | State |
| --- | --- |
| Step 0 Discovery | done: `docs/API.md` |
| M0 Scaffold | done (`native-m0`): CI green on Android, iOS, macOS, Windows |
| M1 Auth | done (`native-m1`): email + Google (system browser), verification, session restore, secure storage |
| M2 Data and sync | done (`native-m2`): drift schema, realtime with backoff, resync on resume, pagination, outbox |
| M3 E2EE v1 interop | done (`native-m3`): fixtures from web crypto, tests pass both ways |
| M4 Chat UI | done, waiting for CI: messages page, chat page, composer, docks, profile, shell |
| M5 Notifications | done, waiting for CI: FCM when configured, local alerts, mute and mention-only, tap opens chat |
| M6 AI chat | next |

## Assumptions

- The Flutter project root is `native/` (so `native/test/fixtures`, `native/PROGRESS.md` match the brief).
- `packages/contracts/openapi.yaml` lags the real server, so the Dart client is written by hand
  against `docs/API.md`.
- Production realtime is Supabase Realtime broadcast (server on Vercel), so the native client
  implements both transports, chosen by `POST /v1/rt/session`, exactly like the web.
- The server has no refresh tokens; "token refresh" means revalidating with `GET /v1/auth/session`
  on start and resume, and signing out on 401.
- Google sign-in, report, block, bug report, per-chat notification prefs, push tokens and the
  attachment hourly limit were added to the server as small backward-compatible routes with tests
  (api.secrets `b23b141`).
- There is no local Android SDK in the build sandbox, so Android is verified in CI like the others.
- E2EE matches the web client: only DMs and groups are sealed. Dock channels (public and private)
  are sent plain and labelled "Not end-to-end encrypted". If any member of a DM or group has no
  published key, the message is sent plain, like the web.
- Signing out deletes this device's E2EE private key; it is restored from the password-wrapped
  backup on the next password sign-in.
- Google-only accounts have no password to wrap the key, so they see a "Set up encryption" state
  that points to "Forgot password" to add one.
- The server does not cap dock size, so the 1,000-member limit is shown client-side ("paid plans
  coming") when a dock is at the cap.
- Push uses the classic FCM registration token (server sends with HTTP v1 `token`). The newer
  installation-ID API in firebase_messaging 17 is not used until the server supports it.
- Without `google-services.json` / `GoogleService-Info.plist`, Firebase is not applied and push is
  off; desktop and in-app notifications still work. OS badge counts on iOS come from APNs; in-app
  badges are on the nav and chat list.
- Username rule is `^[a-z0-9_.]{3,24}$` to match the server. Email verification is skipped when
  `/v1/config` reports `features.emailVerification: false` (production today).

## Blockers

- None. CI runner queues are slow (a full run takes about 15 minutes, newer pushes supersede
  pending runs).

## Next

- M6 AI chat, M7 settings and safety, M9 release engineering, M8 desktop, M10 hardening.
