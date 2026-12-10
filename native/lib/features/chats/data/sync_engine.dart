import 'dart:async';

import '../../../core/api/api_client.dart';
import '../../../core/log/app_log.dart';
import '../../../core/models/conversation.dart';
import '../../../core/models/message.dart';
import '../../../core/models/user.dart';
import '../../../core/realtime/realtime_client.dart';
import 'chat_store.dart';

/// Keeps the local database in step with the server: initial load, live
/// frames, catch-up after reconnect or resume, and older-page loading.
class SyncEngine {
  SyncEngine({
    required this.api,
    required this.store,
    required this.rt,
    required this.myId,
  });

  final ApiClient api;
  final ChatStore store;
  final RealtimeClient rt;
  final String myId;

  /// Called with a user id when their encryption key changed.
  void Function(String userId)? onKeysChanged;

  StreamSubscription<Map<String, dynamic>>? _sub;
  final _typing =
      StreamController<({String chatId, String userId})>.broadcast();
  final _presence = <String, bool>{};
  final _presenceCtl = StreamController<Map<String, bool>>.broadcast();
  final _errors = StreamController<Map<String, dynamic>>.broadcast();
  final _acks = StreamController<MessageView>.broadcast();
  final _incoming = StreamController<MessageView>.broadcast();
  final Set<String> _exhausted = {};
  bool _syncing = false;

  Stream<({String chatId, String userId})> get typing => _typing.stream;
  Stream<Map<String, bool>> get presence => _presenceCtl.stream;
  Map<String, bool> get presenceNow => Map.unmodifiable(_presence);
  Stream<Map<String, dynamic>> get frameErrors => _errors.stream;
  Stream<MessageView> get acks => _acks.stream;

  /// Live messages from other people (not catch-up batches), after they
  /// are stored. Drives local notifications.
  Stream<MessageView> get incoming => _incoming.stream;

  Future<void> start() async {
    _sub ??= rt.frames.listen((f) => unawaited(handle(f)));
    await rt.start();
    unawaited(refreshChats());
  }

  Future<void> stop() async {
    await _sub?.cancel();
    _sub = null;
    await rt.stop();
  }

  /// App came back to the foreground or network returned.
  Future<void> resume() async {
    await rt.kick();
    await refreshChats();
    await catchUp();
  }

  Future<void> refreshChats() async {
    try {
      final list = await api.get<List<dynamic>>(
        '/v1/conversations',
        query: {'include_channels': '1'},
      );
      final convs = list
          .whereType<Map<String, dynamic>>()
          .map((m) => Conversation.fromJson(m.cast<String, dynamic>()))
          .toList();
      await store.replaceChats(convs, includesChannels: true);
    } on Object catch (e) {
      AppLog.warn('sync', 'chat list failed: $e');
      rethrow;
    }
  }

  /// Fetches everything since the newest message we have.
  Future<void> catchUp() async {
    if (_syncing) return;
    _syncing = true;
    try {
      final since = await store.newestServerTime();
      if (since == null) {
        return; // nothing cached yet; chats load their own first page
      }
      final frames = await rt.request({
        't': 'sync',
        'since': since.toIso8601String(),
      });
      for (final f in frames) {
        await handle(f, fromRequest: true);
      }
    } on Object catch (e) {
      AppLog.warn('sync', 'catch-up failed: $e');
    } finally {
      _syncing = false;
    }
  }

  /// Loads the newest page for a chat (when opened) or the page before [before].
  /// Returns false when there is nothing older.
  Future<bool> loadPage(
    String chatId, {
    bool older = false,
    int limit = 50,
  }) async {
    if (older && _exhausted.contains(chatId)) return false;
    final before = older ? await store.oldestServerId(chatId) : null;
    final list = await api.get<List<dynamic>>(
      '/v1/conversations/$chatId/messages',
      query: {'limit': '$limit', 'before': ?before},
    );
    final msgs = list
        .whereType<Map<String, dynamic>>()
        .map((m) => MessageView.fromJson(m.cast<String, dynamic>()))
        .toList();
    await store.upsertMessages(msgs);
    if (msgs.length < limit && (older || before == null)) {
      _exhausted.add(chatId);
    }
    return msgs.length >= limit;
  }

  bool hasOlder(String chatId) => !_exhausted.contains(chatId);

  Future<void> markRead(String chatId, String messageId) async {
    await store.setUnread(chatId, 0);
    if (messageId.startsWith('local:')) return;
    try {
      await api.post<dynamic>(
        '/v1/conversations/$chatId/read',
        body: {'message_id': messageId},
      );
    } on Object {
      // best effort; next open retries
    }
  }

  void sendTyping(String chatId) {
    unawaited(
      rt
          .request({'t': 'typing', 'conversation_id': chatId})
          .then((_) {}, onError: (Object _) {}),
    );
  }

  Future<void> handle(
    Map<String, dynamic> f, {
    bool fromRequest = false,
  }) async {
    try {
      switch (f['t']) {
        case '_connected':
          await catchUp();
        case 'sync.batch':
          final list = (f['messages'] as List? ?? const [])
              .whereType<Map<String, dynamic>>()
              .map((m) => MessageView.fromJson(m.cast<String, dynamic>()))
              .toList();
          await _ensureChats(list);
          await store.upsertMessages(list, bumpUnread: true, myId: myId);
        case 'msg.new':
          final m = MessageView.fromJson(
            (f['message'] as Map).cast<String, dynamic>(),
          );
          await _ensureChats([m]);
          await store.upsertMessages([m], bumpUnread: true, myId: myId);
          if (m.senderId != myId) _incoming.add(m);
        case 'msg.update':
          final m = MessageView.fromJson(
            (f['message'] as Map).cast<String, dynamic>(),
          );
          await store.upsertMessages([m]);
        case 'msg.ack':
          final m = MessageView.fromJson(
            (f['message'] as Map).cast<String, dynamic>(),
          );
          await store.upsertMessages([m]);
          _acks.add(m);
        case 'conversation.upsert':
          await store.upsertChat(
            Conversation.fromJson(
              (f['conversation'] as Map).cast<String, dynamic>(),
            ),
          );
        case 'conversation.remove':
          final id = (f['conversation_id'] ?? f['id']) as String?;
          if (id != null) await store.removeChat(id);
        case 'dock.upsert':
          unawaited(refreshChats().then((_) {}, onError: (Object _) {}));
        case 'user.update':
          final u = f['user'];
          if (u is Map) {
            await store.upsertUsers([User.fromJson(u.cast<String, dynamic>())]);
          }
        case 'presence':
          final id = f['user_id'] as String?;
          if (id != null) {
            _presence[id] = f['online'] == true;
            _presenceCtl.add(Map.unmodifiable(_presence));
          }
        case 'typing':
          final c = f['conversation_id'] as String?;
          final u = f['user_id'] as String?;
          if (c != null && u != null && u != myId) {
            _typing.add((chatId: c, userId: u));
          }
        case 'read':
          if (f['user_id'] == myId && f['conversation_id'] is String) {
            await store.setUnread(f['conversation_id'] as String, 0);
          }
        case 'keys.changed':
          final id = f['user_id'] as String?;
          if (id != null) {
            onKeysChanged?.call(id);
            unawaited(store.redecodeLocked());
          }
        case 'error':
          _errors.add(f);
      }
    } on Object catch (e) {
      AppLog.warn('sync', 'frame ${f['t']} failed: $e');
    }
  }

  Future<void> _ensureChats(List<MessageView> msgs) async {
    for (final id in msgs.map((m) => m.conversationId).toSet()) {
      if (await store.chat(id) == null) {
        try {
          final c = await api.get<Map<String, dynamic>>(
            '/v1/conversations/$id',
          );
          await store.upsertChat(Conversation.fromJson(c));
        } on Object {
          // the chat list refresh will pick it up
        }
      }
    }
  }

  Future<void> dispose() async {
    await stop();
    await _typing.close();
    await _presenceCtl.close();
    await _errors.close();
    await _acks.close();
    await _incoming.close();
  }
}
