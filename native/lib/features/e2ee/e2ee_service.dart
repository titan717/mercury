import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../core/api/api_client.dart';
import '../../core/api/api_error.dart';
import '../../core/crypto/e2ee_v1.dart';
import '../../core/log/app_log.dart';
import '../../core/models/message.dart';
import '../../core/storage/secure_store.dart';

enum E2eState {
  /// Still checking.
  unknown,

  /// This device holds the account key; DMs and private groups are encrypted.
  ready,

  /// The account has a key, but this device needs the password to open it.
  needsPassword,

  /// The account has no key yet (e.g. Google-only, never signed in with a
  /// password). Chats still work but are not end-to-end encrypted from here.
  notSetUp,
}

/// Account encryption state, peer keys, and sealing/opening of messages.
/// Same scheme as the web client (see [encryptBody]); never invents a new one.
class E2eeService {
  E2eeService({required this.api, required this.store, required this.userId});

  final ApiClient api;
  final SecureStore store;
  final String userId;

  IdentityKey? _me;
  final _peers = <String, PeerKey?>{};
  final state = ValueNotifier<E2eState>(E2eState.unknown);
  final _changed = StreamController<void>.broadcast();

  /// Fires when something new can be decrypted (unlocked, peer key changed).
  Stream<void> get changed => _changed.stream;
  bool get isReady => _me != null;
  IdentityKey? get identity => _me;

  String get _slot => '${SecureKeys.e2ePrivate}.$userId';

  /// Loads this device's key (no password needed), then checks the server.
  Future<void> init() async {
    try {
      final raw = await store.read(_slot);
      if (raw != null) {
        _setMe(await IdentityKey.fromPkcs8(unb64u(raw)));
      }
    } on Object catch (e) {
      AppLog.warn('e2e', 'stored key unreadable: $e');
    }
    await refreshState();
  }

  Future<void> refreshState() async {
    try {
      final cur = await _serverKey();
      if (cur == null) {
        state.value = _me == null ? E2eState.notSetUp : E2eState.ready;
        return;
      }
      if (_me != null && _me!.keyId != cur['key_id']) {
        // Key replaced elsewhere (password reset). Our copy is stale.
        await _forgetMe();
      }
      state.value = _me == null ? E2eState.needsPassword : E2eState.ready;
    } on Object {
      if (_me != null) state.value = E2eState.ready;
    }
  }

  Future<Map<String, dynamic>?> _serverKey() async {
    try {
      return await api.get<Map<String, dynamic>>('/v1/me/e2e');
    } on Object catch (raw) {
      final e = ApiError.from(raw);
      if (e.status == 404) return null;
      rethrow;
    }
  }

  void _setMe(IdentityKey k) {
    _me = k;
    _peers[userId] = PeerKey(k.keyId, k.spki);
    state.value = E2eState.ready;
    _changed.add(null);
  }

  Future<void> _forgetMe() async {
    _me = null;
    _peers.remove(userId);
    clearPairCache();
    await store.delete(_slot);
  }

  /// Opens (or creates) the account key with the password just typed.
  /// Never throws: sign-in must not fail because of encryption.
  Future<String> unlockWithPassword(String password) async {
    try {
      final cur = await _serverKey();
      if (cur != null) {
        try {
          final pkcs8 = await unwrapBackup(
            KeyBackup.fromJson((cur['backup'] as Map).cast()),
            password,
          );
          final k = await IdentityKey.fromPkcs8(pkcs8);
          await store.write(_slot, b64u(pkcs8));
          _setMe(k);
          return 'ready';
        } on Object {
          // Password changed via a reset link: the old backup can't be opened. Start a new key.
        }
      }
      final k = await IdentityKey.generate();
      final backup = await wrapBackup(k.pkcs8, password);
      await api.put<dynamic>(
        '/v1/me/e2e',
        body: {
          'public_key': k.spki,
          'key_id': k.keyId,
          'backup': backup.toJson(),
          if (cur != null) 'replace': true,
          if (cur != null) 'password': password,
        },
      );
      await store.write(_slot, b64u(k.pkcs8));
      _setMe(k);
      return cur == null ? 'created' : 'replaced';
    } on Object catch (e) {
      AppLog.warn('e2e', 'unlock failed: ${e.runtimeType}');
      await refreshState();
      return 'failed';
    }
  }

  /// After a password change: re-wrap the backup with the new password.
  Future<void> rewrapBackup(String oldPassword, String newPassword) async {
    try {
      final cur = await _serverKey();
      if (cur == null) return;
      final pkcs8 = await unwrapBackup(
        KeyBackup.fromJson((cur['backup'] as Map).cast()),
        oldPassword,
      );
      await api.patch<dynamic>(
        '/v1/me/e2e',
        body: {
          'key_id': cur['key_id'],
          'backup': (await wrapBackup(pkcs8, newPassword)).toJson(),
        },
      );
    } on Object {
      // next password sign-in makes a fresh key
    }
  }

  /* ---------- peers ---------- */

  void forgetPeer(String id) {
    _peers.remove(id);
    clearPairCache();
    _changed.add(null);
  }

  Future<void> fetchPeers(Iterable<String> ids) async {
    final need = ids.where((id) => !_peers.containsKey(id)).toSet().toList();
    if (need.isEmpty) return;
    for (var i = 0; i < need.length; i += 200) {
      final chunk = need.sublist(
        i,
        i + 200 > need.length ? need.length : i + 200,
      );
      final r = await api.get<Map<String, dynamic>>(
        '/v1/keys',
        query: {'user_ids': chunk.join(',')},
      );
      for (final id in chunk) {
        _peers[id] = null;
      }
      for (final k
          in (r['keys'] as List? ?? const [])
              .whereType<Map<String, dynamic>>()) {
        final p = await trustedPeer(
          k['key_id'] as String,
          k['public_key'] as String,
        );
        if (p != null) _peers[k['user_id'] as String] = p;
      }
    }
  }

  PeerKey? peer(String id) => _peers[id];

  Future<bool> canEncrypt(List<String> memberIds) async {
    if (_me == null || memberIds.isEmpty) return false;
    try {
      await fetchPeers(memberIds);
    } on Object {
      return false;
    }
    return memberIds.every((id) => _peers[id] != null);
  }

  /* ---------- messages ---------- */

  /// Encrypts for every member, or returns null when the chat can't be
  /// encrypted (the caller then sends plain, like the web client).
  Future<String?> seal(
    MessageBody body,
    List<String> memberIds, {
    List<String> mentions = const [],
  }) async {
    final me = _me;
    if (me == null || !await canEncrypt(memberIds)) return null;
    return encryptBody(
      me: me,
      members: {for (final id in memberIds) id: _peers[id]!},
      text: body.text,
      attachments: body.attachments.isEmpty
          ? null
          : body.attachments.map((a) => a.toJson()).toList(),
      replyTo: body.replyTo,
      mentions: mentions,
    );
  }

  /// Codec hook: inner `{text, attachments, kind}` or null if unreadable.
  Future<Map<String, dynamic>?> open(
    Map<String, dynamic> outer,
    String senderId,
  ) async {
    final me = _me;
    if (me == null) return null;
    try {
      await fetchPeers([senderId]);
    } on Object {
      // offline: try with what we have
    }
    final sender = _peers[senderId];
    if (sender == null) return null;
    try {
      final o = await decryptBody(
        outer: outer,
        myUserId: userId,
        me: me,
        sender: sender,
      );
      return o.inner;
    } on Object {
      return null;
    }
  }

  Future<String?> mySafetyCodeWith(String peerId) async {
    final me = _me;
    await fetchPeers([peerId]);
    final p = _peers[peerId];
    if (me == null || p == null) return null;
    return safetyCode(me.spki, p.spki);
  }

  Future<void> signOut() async {
    await _forgetMe();
  }

  void dispose() {
    unawaited(_changed.close());
    state.dispose();
  }
}
