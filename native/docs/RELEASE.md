# Releasing Mercury native

The version lives in one place: `version:` in `native/pubspec.yaml`
(`1.0.0+7` = version name `1.0.0`, build number `7`).

## Cut a release

1. Bump `version:` in `native/pubspec.yaml` (always raise the build number).
2. Commit and push to `main`; wait for the **Native (Flutter)** workflow to be green.
3. Tag and push: `git tag native-v1.0.0 && git push origin native-v1.0.0`.
   The tag must equal `native-v<version name>` or the run stops.
4. **Native release** (`.github/workflows/native-release.yml`) builds every target
   and publishes a GitHub Release with:
   - `Mercury-<v>-android.apk` and `Mercury-<v>-android.aab`
   - `Mercury-<v>-windows-x64-setup.exe` (Inno Setup) and `Mercury-<v>-windows-x64.zip`
   - `Mercury-<v>-macos.dmg`
   - `Mercury-<v>-ios.ipa` (signed) or `Mercury-<v>-ios-unsigned.ipa`
   - `SHA256SUMS.txt`
5. It also refreshes `appcast.xml` on the `native-appcast` release. The desktop
   apps read it for auto-update:
   `https://github.com/titan717/mercury/releases/download/native-appcast/appcast.xml`.
6. Set `APP_LATEST_VERSION` (and `APP_MIN_VERSION` if you want to force upgrades)
   on the API (Vercel project for `api.secrets`) so the in-app update check sees it.
   Per-platform overrides: `APP_LATEST_VERSION_ANDROID`, `_IOS`, `_WINDOWS`, `_MACOS`.

Native releases are published with `--latest=false`, so the existing desktop
(Tauri) `v*` releases keep the "Latest" badge. The web `/download` page picks
the newest `native-v*` release.

## Secrets

Every secret is optional. Without it the matching step is skipped and the build
still ships, as described in the "Without it" column.

Add them in GitHub under **Settings → Secrets and variables → Actions** in `titan717/mercury`.

| Secret | Used for | Without it |
| --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Release keystore (`base64 -w0 release.jks`) | APK/AAB are debug-signed: fine for sideloading, rejected by Play |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password | — |
| `ANDROID_KEY_ALIAS` | Key alias | — |
| `ANDROID_KEY_PASSWORD` | Key password (optional; defaults to the store password, as in the existing PKCS12 keystore) | — |
| `GOOGLE_SERVICES_JSON_BASE64` | `android/app/google-services.json` (FCM) | No push on Android; in-app notifications only |
| `GOOGLE_SERVICE_INFO_PLIST_BASE64` | `ios/Runner/GoogleService-Info.plist` (FCM) | No push on iOS |
| `FIREBASE_DART_DEFINES` | Space-separated `FIREBASE_API_KEY=… FIREBASE_PROJECT_ID=… FIREBASE_SENDER_ID=… FIREBASE_ANDROID_APP_ID=… FIREBASE_IOS_APP_ID=…` | Push switched off (the app checks `AppConfig.firebaseConfigured`) |
| `IOS_CERT_P12_BASE64` / `IOS_CERT_PASSWORD` | Apple Distribution certificate | Unsigned IPA (not installable) |
| `IOS_PROVISIONING_PROFILE_BASE64` | App Store profile for `gg.mercury.mercury` | Unsigned IPA |
| `APPLE_TEAM_ID` | Team for iOS export and macOS notarization | — |
| `ASC_KEY_ID` / `ASC_ISSUER_ID` / `ASC_KEY_P8_BASE64` | App Store Connect API key, uploads the IPA to TestFlight | Signed IPA is attached to the release only |
| `MACOS_CERT_P12_BASE64` / `MACOS_CERT_PASSWORD` | Developer ID Application certificate | Unsigned DMG (right-click → Open on first launch) |
| `APPLE_ID` / `APPLE_APP_SPECIFIC_PASSWORD` | Notarization with `notarytool` | Signed but not notarized |
| `WINDOWS_CERT_PFX_BASE64` / `WINDOWS_CERT_PASSWORD` | Authenticode signing of `mercury.exe` and the installer | Unsigned (SmartScreen warning) |
| `SPARKLE_ED_SIGNATURE_MACOS` / `_WINDOWS` | Optional EdDSA signatures in the appcast | Unsigned appcast entries (Sparkle on macOS needs `SUPublicEDKey` plus signatures for silent updates; until then the in-app update check links to the download page) |

### Server-side (api.secrets, Vercel env)

| Variable | Purpose |
| --- | --- |
| `FCM_SERVICE_ACCOUNT` | Firebase service-account JSON, so the API can send push (HTTP v1) |
| `APP_LATEST_VERSION`, `APP_MIN_VERSION` (+ `_<PLATFORM>`) | In-app update check |
| `APP_DOWNLOAD_URL` | Download link shown by the update check (defaults to the web `/download`) |
| `SUPABASE_ANON_KEY` | Google sign-in through Supabase |

### Supabase (project `kiloosyxbaoarmayknny`)

Enable the Google provider and add these redirect URLs to the allow list:
`mercury://auth-callback` (Android/iOS/macOS) and `http://127.0.0.1/**` (Windows loopback).

## Distribution

- Android: APK from the downloads page (sideload). Upload the AAB to Play once a keystore exists.
- iOS: TestFlight (needs all iOS + ASC secrets).
- Windows: signed Inno Setup installer; zip as a fallback.
- macOS: notarized DMG.

## Local builds

```bash
cd native
flutter pub get
flutter build apk --release            # debug-signed without key.properties
flutter build windows --release        # on Windows
flutter build macos --release          # on macOS
flutter build ios --release --no-codesign
```

Optional build flags: `--dart-define=MERCURY_API_URL=…`, `MERCURY_WEB_URL`, `MERCURY_APPCAST_URL`, and the `FIREBASE_*` values above.
