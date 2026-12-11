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
| M4 Chat UI | done (`native-m4`): messages page, chat page, composer, docks, profile, shell |
| M5 Notifications | done (`native-m5`): FCM when configured, local alerts, mute and mention-only, tap opens chat |
| M6 AI chat | done (`native-m6`): streaming, model selector (search, free/paid, last used per chat), effort slider, provider presets with Test connection, 429 countdown |
| M7 Settings and safety | done (`native-m7`): profile, password, appearance, notifications, AI providers, blocked users, report, bug report, legal, delete-account link, update check |
| M8 Desktop | done (`native-m8`): three-pane when wide, bottom nav when narrow, min window 420x560 with saved size, Ctrl/Cmd+K switcher, desktop notifications, auto_updater on the appcast |
| M9 Release engineering | done (`native-m9`): `native-release.yml`, APK/AAB, Windows installer + zip, DMG, IPA, SHA-256 sums, appcast, `docs/RELEASE.md` |
| M10 Hardening | done: crypto/outbox/sync/AI/settings tests, 10,000-message test, widget tests for list/AI screens, semantics labels, 2x text test, empty/error/retry states |
| Web `/download` | done: reads the newest `native-v*` release, detects OS, lists every platform with SHA-256 |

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

- AI chats are stored only on the device, in the per-user drift key-value table (`ai.chats`).
  API keys are kept in secure storage as `mercury.ai.key.<provider>` and never synced.
- OpenRouter "Test connection" calls `https://openrouter.ai/api/v1/key`; other providers list models.
- The model list is cached for 6 hours, with a bundled fallback list when offline. "Free" means
  zero prompt and completion price.
- window_manager 0.7 ships a new API; the app uses it (not `legacy.dart`).
- The desktop appcast lives on a fixed release, `native-appcast`. Native releases are published
  with `--latest=false` so the Tauri `v*` releases keep "Latest".
- Delete account opens `${webUrl}/settings/account` (the server has no native delete flow yet).
- Sparkle on macOS needs an EdDSA key or a Developer ID signature to update in place; without
  them the update check still offers the download page.
- Android release builds skip AGP lint (it crashed on a plugin's Javadoc); the Dart analyzer is the gate.

## 0.7.0

- Version 0.7.0+2. AI chats now use the agent toolkit's web tools (web search, read a page, deep
  research with numbered sources). They run on the server and change nothing, so the native app
  needs no approval UI yet. Tool activity shows in the thinking panel.
- Assumption: Dock and chat tools stay web-only for now; they need on-device decryption and an
  approval sheet in the native app, which is the next step.

## Blockers

- None. CI runner queues are slow (a full run takes about 15 minutes, newer pushes supersede
  pending runs).

## Next

- See `docs/HANDOFF.md` for the secrets and human steps, known gaps and backlog.
