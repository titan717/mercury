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
