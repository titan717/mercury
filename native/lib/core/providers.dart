import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api/api_client.dart';
import 'storage/secure_store.dart';

/// Overridden in tests with [MemoryStore].
final secureStoreProvider = Provider<SecureStore>((ref) => KeychainStore());

/// The current bearer token, kept in memory for synchronous header access.
class TokenHolder {
  String? token;
}

final tokenHolderProvider = Provider<TokenHolder>((ref) => TokenHolder());

final apiClientProvider = Provider<ApiClient>((ref) {
  final holder = ref.watch(tokenHolderProvider);
  final client = ApiClient(token: () => holder.token);
  ref.onDispose(client.dispose);
  return client;
});

/// The password typed at sign-in/sign-up, held in memory only until the
/// encryption key is unlocked, then cleared.
class PendingPassword {
  String? value;
  String? take() {
    final v = value;
    value = null;
    return v;
  }
}

final pendingPasswordProvider = Provider<PendingPassword>(
  (ref) => PendingPassword(),
);

/// Work to run (best effort, before the session token is revoked) when the
/// user signs out, e.g. unregistering the push token.
class SignOutHooks {
  final _hooks = <Future<void> Function()>[];
  void add(Future<void> Function() hook) => _hooks.add(hook);
  void remove(Future<void> Function() hook) => _hooks.remove(hook);
  Future<void> run() async {
    for (final h in List.of(_hooks)) {
      try {
        await h().timeout(const Duration(seconds: 4));
      } on Object {
        // Best effort.
      }
    }
  }
}

final signOutHooksProvider = Provider<SignOutHooks>((ref) => SignOutHooks());
