import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/db/database.dart' hide User, Attachment;
import '../../../core/models/user.dart';
import '../../../core/models/message.dart';
import '../../../core/providers.dart';
import '../../../core/realtime/realtime_client.dart';
import '../../../core/storage/secure_store.dart';
import '../../e2ee/e2ee_service.dart';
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
    this.e2ee,
    this._password,
    this._seal,
    this.api,
  );

  factory ChatSession.open({
    required String userId,
    required String? deviceId,
    required ApiClient api,
    required String? Function() token,
    required SecureStore secure,
    String? password,
    AppDatabase? db,
  }) {
    final database = db ?? AppDatabase.forUser(userId);
    final codec = MessageCodec();
    final store = ChatStore(database, codec);
    final rt = RealtimeClient(api: api, token: token);
    final sync = SyncEngine(api: api, store: store, rt: rt, myId: userId);
    final e2ee = E2eeService(api: api, store: secure, userId: userId);
    Future<Sealed> seal(String chatId, MessageBody body) async {
      final chat = await store.chat(chatId);
      if (chat != null && (chat.kind == 'dm' || chat.kind == 'group')) {
        final members = await store.memberIds(chatId);
        final ct = await e2ee.seal(
          body,
          members,
          mentions: await _mentions(store, members, body.text),
        );
        if (ct != null) return (ciphertext: ct, nonce: null, encrypted: true);
      }
      return (
        ciphertext: MessageCodec.encodePlain(body),
        nonce: null,
        encrypted: false,
      );
    }

    final outbox = OutboxService(
      db: database,
      store: store,
      api: api,
      myId: userId,
      deviceId: deviceId,
      seal: seal,
    );
    sync.onKeysChanged = e2ee.forgetPeer;
    return ChatSession._(
      userId,
      deviceId,
      database,
      store,
      codec,
      rt,
      sync,
      outbox,
      e2ee,
      password,
      seal,
      api,
    );
  }

  static Future<List<String>> _mentions(
    ChatStore store,
    List<String> members,
    String text,
  ) async {
    if (!text.contains('@')) return const [];
    final names = RegExp(
      r'@([a-z0-9_.]{3,24})',
      caseSensitive: false,
    ).allMatches(text).map((m) => m.group(1)!.toLowerCase()).toSet();
    final out = <String>[];
    for (final id in members) {
      final u = await store.user(id);
      if (u != null && names.contains(u.username.toLowerCase())) out.add(id);
    }
    return out;
  }

  final String userId;
  final String? deviceId;
  final AppDatabase db;
  final ChatStore store;
  final MessageCodec codec;
  final RealtimeClient rt;
  final SyncEngine sync;
  final OutboxService outbox;
  final E2eeService e2ee;
  String? _password;
  final Sealer _seal;
  final ApiClient api;

  /* ---------- attachments (5 per rolling hour, enforced by the server) ---------- */

  static const attachmentsPerHour = 5;

  Future<List<int>> _uploadTimes() async {
    final raw = await db.getKv('att.times');
    final cut = DateTime.now().millisecondsSinceEpoch - 3600 * 1000;
    if (raw == null) return [];
    return raw
        .split(',')
        .map(int.tryParse)
        .whereType<int>()
        .where((t) => t > cut)
        .toList();
  }

  /// How many uploads are left this hour (local estimate; the server decides).
  Future<int> attachmentsLeft() async =>
      (attachmentsPerHour - (await _uploadTimes()).length).clamp(
        0,
        attachmentsPerHour,
      );

  /// Uploads one file. Throws [ApiError] `attachment_limit` (429) at the cap.
  Future<Attachment> upload(List<int> bytes, String name, String mime) async {
    final form = FormData.fromMap({
      'file': MultipartFile.fromBytes(
        bytes,
        filename: name,
        contentType: DioMediaType.parse(mime),
      ),
    });
    final r = await api.post<Map<String, dynamic>>(
      '/v1/attachments',
      body: form,
    );
    final times = await _uploadTimes()
      ..add(DateTime.now().millisecondsSinceEpoch);
    await db.setKv('att.times', times.join(','));
    return Attachment.fromJson(r);
  }

  /* ---------- message actions ---------- */

  Future<void> edit(String chatId, String messageId, MessageBody body) async {
    final sealed = await _seal(chatId, body);
    final r = await api.patch<Map<String, dynamic>>(
      '/v1/messages/$messageId',
      body: {'ciphertext': sealed.ciphertext, 'nonce': sealed.nonce},
    );
    final m = MessageView.fromJson(r);
    await store.upsertMessages([m]);
  }

  Future<void> deleteMessage(String messageId) async {
    final r = await api.delete<Map<String, dynamic>>('/v1/messages/$messageId');
    await store.upsertMessages([MessageView.fromJson(r)]);
  }

  Future<void> react(String messageId, String emoji, {required bool on}) async {
    final r = on
        ? await api.post<Map<String, dynamic>>(
            '/v1/messages/$messageId/reactions',
            body: {'emoji': emoji},
          )
        : await api.delete<Map<String, dynamic>>(
            '/v1/messages/$messageId/reactions/${Uri.encodeComponent(emoji)}',
          );
    await store.upsertMessages([MessageView.fromJson(r)]);
  }

  AppLifecycleListener? _life;
  StreamSubscription<RtStatus>? _rtSub;

  Future<void> start() async {
    e2ee.state.addListener(_onE2e);
    final pw = _password;
    _password = null;
    unawaited(() async {
      await e2ee.init();
      // A password sign-in opens (or creates) the account key on this device.
      if (pw != null && !e2ee.isReady) {
        await e2ee.unlockWithPassword(pw);
      }
    }());
    _life = AppLifecycleListener(onResume: () => unawaited(resume()));
    _rtSub = rt.status.listen((s) {
      if (s == RtStatus.online) unawaited(outbox.wake());
    });
    unawaited(outbox.pump());
    await sync.start();
    unawaited(syncPrefs());
  }

  /* ---------- per-chat notification mode (all | mentions | mute) ---------- */

  Future<void> syncPrefs() async {
    try {
      final r = await api.get<Map<String, dynamic>>('/v1/me/chat-prefs');
      for (final p
          in (r['prefs'] as List? ?? const [])
              .whereType<Map<String, dynamic>>()) {
        final id = p['conversation_id'], mode = p['mode'];
        if (id is String && mode is String) await store.setNotifyMode(id, mode);
      }
    } on Object {
      // Offline or older server: keep the local values.
    }
  }

  Future<void> setNotifyMode(String chatId, String mode) async {
    final before = (await store.chat(chatId))?.notifyMode ?? 'all';
    await store.setNotifyMode(chatId, mode);
    try {
      await api.put<dynamic>(
        '/v1/me/chat-prefs',
        body: {'conversation_id': chatId, 'mode': mode},
      );
    } on Object {
      await store.setNotifyMode(chatId, before);
      rethrow;
    }
  }

  void _onE2e() {
    if (e2ee.isReady && codec.decryptE2e == null) {
      codec.decryptE2e = e2ee.open;
      unawaited(store.redecodeLocked());
    } else if (!e2ee.isReady) {
      codec.decryptE2e = null;
    }
  }

  /// Unlock from the "enter your password" prompt.
  Future<bool> unlock(String password) async {
    await e2ee.unlockWithPassword(password);
    return e2ee.isReady;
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
    e2ee.state.removeListener(_onE2e);
    e2ee.dispose();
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
    secure: ref.read(secureStoreProvider),
    password: ref.read(pendingPasswordProvider).take(),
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

final usersProvider = StreamProvider<Map<String, User>>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const <String, User>{});
  return s.store.watchUsers();
});

final totalUnreadProvider = StreamProvider<int>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(0);
  return s.store.watchTotalUnread();
});

final e2eStateProvider = StreamProvider<E2eState>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(E2eState.unknown);
  final ctl = StreamController<E2eState>();
  void push() => ctl.add(s.e2ee.state.value);
  s.e2ee.state.addListener(push);
  push();
  ref.onDispose(() {
    s.e2ee.state.removeListener(push);
    unawaited(ctl.close());
  });
  return ctl.stream;
});

final presenceProvider = StreamProvider<Map<String, bool>>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const {});
  final ctl = StreamController<Map<String, bool>>();
  ctl.add(s.sync.presenceNow);
  final sub = s.sync.presence.listen(ctl.add);
  ref.onDispose(() {
    unawaited(sub.cancel());
    unawaited(ctl.close());
  });
  return ctl.stream;
});
