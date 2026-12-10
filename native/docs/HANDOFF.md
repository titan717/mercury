# Mercury native: handoff

One Flutter codebase in `native/` builds Android, iOS, Windows and macOS. There is no WebView
anywhere. The backend is `titan717/api.secrets` (production API `https://secretsapi.vercel.app`).

## Run each target

Install Flutter stable (3.50+), then from `native/`:

```sh
flutter pub get
flutter analyze && flutter test
flutter run -d android      # device or emulator
flutter run -d ios          # macOS + Xcode; open ios/Runner.xcworkspace to pick a team
flutter run -d macos        # macOS + Xcode
flutter run -d windows      # Windows + Visual Studio "Desktop development with C++"
```

Optional build-time settings are `--dart-define`s (all have production defaults):
`MERCURY_API_URL`, `MERCURY_WEB_URL`, `MERCURY_APPCAST_URL`, and the `FIREBASE_*` values that
`tool/release/defines.sh` emits. Nothing needs a secret to build or run.

CI: `.github/workflows/native.yml` (analyze, test, all four builds on every push under
`native/**`). Releases: `.github/workflows/native-release.yml`, see `docs/RELEASE.md`.

## What the human must do

1. Supabase (project `kiloosyxbaoarmayknny`): enable the Google provider and add
   `mercury://auth-callback` and `http://127.0.0.1/**` to the redirect allow-list.
2. API (Vercel project for `api.secrets`): set `SUPABASE_ANON_KEY`, `FCM_SERVICE_ACCOUNT`
   (Firebase service-account JSON) and `APP_LATEST_VERSION` (plus `APP_MIN_VERSION` to force updates).
3. Firebase: create Android app `gg.mercury.app` and iOS app `gg.mercury.mercury`; add the
   `google-services.json` / `GoogleService-Info.plist` contents as GitHub secrets (never commit them).
4. Signing secrets in GitHub Actions (table in `docs/RELEASE.md`):
   - Android keystore: `ANDROID_KEYSTORE_BASE64`, password, alias, key password.
   - Apple: distribution certificate (.p12) + password, provisioning profile, team ID,
     App Store Connect API key (for TestFlight), Developer ID certificate and notarization
     credentials (for the DMG), optional Sparkle EdDSA key.
   - Windows: code-signing certificate (.pfx) + password.
5. Cut the first release: bump `version:` in `pubspec.yaml`, push, then
   `git tag native-v<version> && git push origin native-v<version>`.
   The web `/download` page and the desktop appcast pick it up automatically.

## Known gaps

- Unsigned builds: Android is debug-signed, iOS IPA is unsigned (no TestFlight), the DMG is not
  notarized (Gatekeeper warns), the Windows installer is unsigned (SmartScreen warns).
- Push is off until the Firebase files and `FCM_SERVICE_ACCOUNT` are added; desktop and in-app
  alerts work without it.
- Google sign-in only works after step 1 above.
- Delete account opens the web settings page.
- AI chats are device-only (no sync), and server AI keys are off in production, so users add
  their own provider key.
- Moments, deep research, council, skills, GitHub connect, GIF picker, multi-account, E2EE v2,
  calls and Linux are out of scope for v1.

## Backlog

1. Native delete-account flow and data export.
2. Sync AI chats across devices (opt-in, server side).
3. GIF picker and richer attachment previews (video, PDF thumbnails).
4. Multi-account manager.
5. E2EE v2 with forward secrecy (do not market v1 as Signal protocol).
6. Integration tests on real devices (Firebase Test Lab, macOS/Windows runners).
7. Play Store and App Store listings once signing is in place.
