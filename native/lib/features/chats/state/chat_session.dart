import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/db/database.dart' hide User;
import '../../../core/models/message.dart';
import '../../../core/providers.dart';
import '../../../core/realtime/realtime_client.dart';
import '../../auth/state/auth_controller.dart';
import '../data/chat_store.dart';
import '../data/message_codec.dart';
import '../data/outbox.dart';
import '../data/sync_engine.dart';

/// Everything that lives for one signed-in account: its database, the sync
/// engine, the realtime connection and the outbox.
class ChatSession {
  ChatSession._(
    this.userId,
    this.deviceId,
    this.db,
    this.store,
    this.codec,
    this.rt,
    this.sync,
    this.outbox,
  );

  factory ChatSession.open({
    required String userId,
    required String? deviceId,
    required ApiClient api,
    required String? Function() token,
    AppDatabase? db,
  }) {
    final database = db ?? AppDatabase.forUser(userId);
    final codec = MessageCodec();
    final store = ChatStore(database, codec);
    final rt = RealtimeClient(api: api, token: token);
    final sync = SyncEngine(api: api, store: store, rt: rt, myId: userId);
    final outbox = OutboxService(
      db: database,
      store: store,
      api: api,
      myId: userId,
      deviceId: deviceId,
      seal: (chatId, body) async => (
        ciphertext: MessageCodec.encodePlain(body),
        nonce: null,
        encrypted: false,
      ),
    );
    return ChatSession._(
      userId,
      deviceId,
      database,
      store,
      codec,
      rt,
      sync,
      outbox,
    );
  }

  final String userId;
  final String? deviceId;
  final AppDatabase db;
  final ChatStore store;
  final MessageCodec codec;
  final RealtimeClient rt;
  final SyncEngine sync;
  final OutboxService outbox;
  AppLifecycleListener? _life;
  StreamSubscription<RtStatus>? _rtSub;

  Future<void> start() async {
    _life = AppLifecycleListener(onResume: () => unawaited(resume()));
    _rtSub = rt.status.listen((s) {
      if (s == RtStatus.online) unawaited(outbox.wake());
    });
    unawaited(outbox.pump());
    await sync.start();
  }

  Future<void> resume() async {
    unawaited(outbox.wake());
    try {
      await sync.resume();
    } on Object {
      // offline; realtime reconnect will retry
    }
  }

  Future<String> send(String chatId, MessageBody body) =>
      outbox.send(chatId, body);

  Future<void> close() async {
    _life?.dispose();
    await _rtSub?.cancel();
    outbox.dispose();
    await sync.dispose();
    await rt.dispose();
    await db.close();
  }
}

/// Lets tests swap the on-disk database for an in-memory one.
final chatDatabaseFactoryProvider =
    Provider<AppDatabase Function(String userId)>((ref) => AppDatabase.forUser);

final chatSessionProvider = Provider<ChatSession?>((ref) {
  final key = ref.watch(
    authControllerProvider.select((s) {
      final v = s.value;
      return v == null ? null : (v.user.id, v.deviceId);
    }),
  );
  if (key == null) return null;
  final holder = ref.read(tokenHolderProvider);
  final s = ChatSession.open(
    userId: key.$1,
    deviceId: key.$2,
    api: ref.read(apiClientProvider),
    token: () => holder.token,
    db: ref.read(chatDatabaseFactoryProvider)(key.$1),
  );
  unawaited(s.start());
  ref.onDispose(() => unawaited(s.close()));
  return s;
});

final rtStatusProvider = StreamProvider<RtStatus>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(RtStatus.offline);
  return s.rt.status;
});

final chatListProvider = StreamProvider<List<Chat>>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const []);
  return s.store.watchChats();
});

final usersProvider = StreamProvider((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const <String, Never>{});
  return s.store.watchUsers();
});

final totalUnreadProvider = StreamProvider<int>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(0);
  return s.store.watchTotalUnread();
});
