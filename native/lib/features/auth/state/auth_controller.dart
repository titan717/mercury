import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_error.dart';
import '../../../core/log/app_log.dart';
import '../../../core/models/user.dart';
import '../../../core/providers.dart';
import '../../../core/storage/secure_store.dart';
import '../data/auth_repository.dart';
import '../data/google_sign_in.dart';

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    ref.watch(apiClientProvider),
    ref.watch(secureStoreProvider),
  ),
);

final googleSignInProvider = Provider<GoogleSignIn>(
  (ref) => GoogleSignIn(ref.watch(authRepositoryProvider)),
);

/// `null` = signed out. Restores from the keychain instantly (offline-first)
/// and re-validates with the server in the background.
final authControllerProvider = AsyncNotifierProvider<AuthController, Session?>(
  AuthController.new,
);

final currentUserProvider = Provider<User?>(
  (ref) => ref.watch(authControllerProvider).value?.user,
);

class AuthController extends AsyncNotifier<Session?> {
  StreamSubscription<void>? _unauth;

  AuthRepository get _repo => ref.read(authRepositoryProvider);

  @override
  Future<Session?> build() async {
    _unauth = ref
        .read(apiClientProvider)
        .onUnauthorized
        .listen((_) => _expired());
    ref.onDispose(() => _unauth?.cancel());
    final stored = await _repo.loadStored();
    if (stored == null) return null;
    _setToken(stored.token);
    unawaited(_revalidate(stored));
    return stored;
  }

  void _setToken(String? t) => ref.read(tokenHolderProvider).token = t;

  Future<void> _revalidate(Session s) async {
    try {
      final fresh = await _repo.refresh(s);
      await _adopt(fresh);
    } on ApiError catch (e) {
      if (e.isUnauthorized) await _expired();
      // Offline: keep the stored session.
    }
  }

  Future<void> _adopt(Session s) async {
    _setToken(s.token);
    await _repo.persist(s);
    state = AsyncData(s);
  }

  Future<void> _expired() async {
    if (state.value == null) return;
    AppLog.info('auth', 'session expired');
    await _repo.clear();
    _setToken(null);
    state = const AsyncData(null);
  }

  Future<void> login(String identifier, String password) async {
    final s = await _repo.login(identifier, password);
    ref.read(pendingPasswordProvider).value = password;
    await _adopt(s);
  }

  Future<void> signup({
    required String username,
    required String password,
    required String email,
    String? displayName,
    String? birthday,
  }) async {
    final s = await _repo.signup(
      username: username,
      password: password,
      email: email,
      displayName: displayName,
      birthday: birthday,
    );
    ref.read(pendingPasswordProvider).value = password;
    await _adopt(s);
  }

  Future<void> signInWithGoogle() async {
    await _adopt(await ref.read(googleSignInProvider).signIn());
  }

  /// Re-reads the profile (e.g. after verifying email).
  Future<void> reloadUser() async {
    final s = state.value;
    if (s == null) return;
    final user = await _repo.me();
    await _adopt(s.copyWith(user: user));
  }

  Future<void> verifyEmail(String token) async {
    await _repo.verifyEmail(token);
    await reloadUser();
  }

  Future<void> signOut() async {
    final uid = state.value?.user.id;
    await ref.read(signOutHooksProvider).run();
    await _repo.logout();
    if (uid != null) {
      await ref
          .read(secureStoreProvider)
          .delete('${SecureKeys.e2ePrivate}.$uid');
    }
    await _repo.clear();
    _setToken(null);
    state = const AsyncData(null);
  }
}

/// `GET /v1/config` (feature flags). Null until loaded or when offline.
final serverConfigProvider = FutureProvider<Map<String, dynamic>?>((ref) async {
  try {
    return await ref.read(authRepositoryProvider).config();
  } on Object {
    return null;
  }
});

/// Whether this server requires verified email. Defaults to false when the
/// config hasn't loaded, so an offline start never blocks on verification.
final emailVerificationRequiredProvider = Provider<bool>((ref) {
  final cfg = ref.watch(serverConfigProvider).value;
  final f = cfg?['features'];
  return f is Map && f['emailVerification'] == true;
});
