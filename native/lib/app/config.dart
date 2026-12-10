/// Build-time configuration (`--dart-define`). Nothing secret lives here.
abstract final class AppConfig {
  static const apiUrl = String.fromEnvironment(
    'MERCURY_API_URL',
    defaultValue: 'https://secretsapi.vercel.app',
  );

  /// Web app origin, used for legal pages and the downloads page.
  static const webUrl = String.fromEnvironment(
    'MERCURY_WEB_URL',
    defaultValue: 'https://secretsgg.vercel.app',
  );

  /// Sparkle / WinSparkle appcast feed for desktop auto-update. Empty = off.
  static const appcastUrl = String.fromEnvironment('MERCURY_APPCAST_URL');

  /// Firebase (push only). All empty = push switched off.
  static const firebaseApiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const firebaseProjectId = String.fromEnvironment(
    'FIREBASE_PROJECT_ID',
  );
  static const firebaseSenderId = String.fromEnvironment('FIREBASE_SENDER_ID');
  static const firebaseAndroidAppId = String.fromEnvironment(
    'FIREBASE_ANDROID_APP_ID',
  );
  static const firebaseIosAppId = String.fromEnvironment('FIREBASE_IOS_APP_ID');

  static bool get firebaseConfigured =>
      firebaseApiKey.isNotEmpty &&
      firebaseProjectId.isNotEmpty &&
      firebaseSenderId.isNotEmpty;

  /// Custom URL scheme for deep links and the mobile OAuth redirect.
  static const scheme = 'mercury';

  static String get termsUrl => '$webUrl/legal/terms';
  static String get privacyUrl => '$webUrl/legal/privacy';
  static String get legalUrl => '$webUrl/legal';
  static String get downloadUrl => '$webUrl/download';
  static String get forgotUrl => '$webUrl/forgot';

  static String get apiBase => apiUrl.replaceAll(RegExp(r'/+$'), '');

  static String get wsBase => apiBase.replaceFirst(RegExp('^http'), 'ws');

  static String resolve(String? path) {
    if (path == null || path.isEmpty) return '';
    if (RegExp(r'^(https?:|data:)').hasMatch(path)) return path;
    return '$apiBase${path.startsWith('/') ? '' : '/'}$path';
  }
}
