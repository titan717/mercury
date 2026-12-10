import 'dart:async';
import 'dart:math';

import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_error.dart';
import '../../../core/db/database.dart' hide User;
import '../../../core/log/app_log.dart';
import '../../../core/models/message.dart';
import 'chat_store.dart';

/// Wire form of an outgoing message.
typedef Sealed = ({String ciphertext, String? nonce, bool encrypted});

/// Seals a body for a chat (plain JSON or E2EE v1). Throws [SealError] when
/// the chat needs encryption this device can't do yet.
typedef Sealer = Future<Sealed> Function(String chatId, MessageBody body);

class SealError implements Exception {
  SealError(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Durable send queue. A message is written locally first (echo + outbox row
/// in one go), then sent in order per chat. Network errors and 429/5xx retry
/// with backoff; other 4xx mark the message failed so the user can retry or
/// delete it. Nothing is lost on restart: rows stay until the server acks.
class OutboxService {
  OutboxService({
    required this.db,
    required this.store,
    required this.api,
    required this.myId,
    required this.deviceId,
    required this.seal,
    DateTime Function()? clock,
  }) : _now = clock ?? DateTime.now;

  final AppDatabase db;
  final ChatStore store;
  final ApiClient api;
  final String myId;
  final String? deviceId;
  Sealer seal;
  final DateTime Function() _now;

  Future<void>? _current;
  bool _again = false;
  Timer? _timer;
  bool _disposed = false;

  static const _uuid = Uuid();

  Future<String> send(
    String chatId,
    MessageBody body, {
    bool encrypted = false,
  }) async {
    final id = _uuid.v4();
    final at = _now();
    await db.transaction(() async {
      await store.insertEcho(
        clientMsgId: id,
        chatId: chatId,
        senderId: myId,
        body: body,
        at: at,
        encrypted: encrypted,
      );
      await db
          .into(db.outbox)
          .insert(
            OutboxCompanion.insert(
              clientMsgId: id,
              chatId: chatId,
              payload: body.toCache(),
              createdAt: at.toUtc().millisecondsSinceEpoch,
            ),
          );
    });
    unawaited(pump());
    return id;
  }

  Future<void> retry(String clientMsgId) async {
    await (db.update(
      db.outbox,
    )..where((t) => t.clientMsgId.equals(clientMsgId))).write(
      const OutboxCompanion(
        status: Value('queued'),
        nextAttemptAt: Value(0),
        error: Value(null),
      ),
    );
    await store.setEchoStatus(clientMsgId, 'queued');
    unawaited(pump());
  }

  Future<void> discard(String clientMsgId) async {
    await (db.delete(
      db.outbox,
    )..where((t) => t.clientMsgId.equals(clientMsgId))).go();
    await store.deleteEcho(clientMsgId);
  }

  /// Retry everything waiting (network came back / app resumed).
  Future<void> wake() async {
    await (db.update(db.outbox)..where((t) => t.status.equals('queued'))).write(
      const OutboxCompanion(nextAttemptAt: Value(0)),
    );
    unawaited(pump());
  }

  Stream<int> watchPending() {
    final c = db.outbox.clientMsgId.count();
    final q = db.selectOnly(db.outbox)
      ..addColumns([c])
      ..where(db.outbox.status.isNotIn(['failed']));
    return q.watchSingle().map((r) => r.read(c) ?? 0);
  }

  Future<String?> errorFor(String clientMsgId) async => (await (db.select(
    db.outbox,
  )..where((t) => t.clientMsgId.equals(clientMsgId))).getSingleOrNull())?.error;

  /// Sends everything due. Calls while a pass is running join that pass
  /// (and trigger one more), so awaiting this always means "queue drained".
  Future<void> pump() {
    if (_disposed) return Future.value();
    final cur = _current;
    if (cur != null) {
      _again = true;
      return cur;
    }
    final f = _loop();
    _current = f;
    return f.whenComplete(() => _current = null);
  }

  Future<void> _loop() async {
    do {
      _again = false;
      await _drain();
    } while (_again && !_disposed);
  }

  Future<void> _drain() async {
    final rows =
        await (db.select(db.outbox)
              ..where((t) => t.status.isIn(['queued', 'sending']))
              ..orderBy([(t) => OrderingTerm.asc(t.createdAt)]))
            .get();
    final blocked = <String>{};
    int? soonest;
    final now = _now().millisecondsSinceEpoch;
    for (final r in rows) {
      if (_disposed) return;
      if (blocked.contains(r.chatId)) continue;
      if (r.nextAttemptAt > now) {
        blocked.add(r.chatId); // keep order within a chat
        soonest = soonest == null
            ? r.nextAttemptAt
            : min(soonest, r.nextAttemptAt);
        continue;
      }
      final ok = await _sendOne(r);
      if (!ok) {
        blocked.add(r.chatId);
        final next =
            (await (db.select(db.outbox)
                      ..where((t) => t.clientMsgId.equals(r.clientMsgId)))
                    .getSingleOrNull())
                ?.nextAttemptAt;
        if (next != null && next > 0) {
          soonest = soonest == null ? next : min(soonest, next);
        }
      }
    }
    _timer?.cancel();
    if (soonest != null && !_disposed) {
      final wait = max(0, soonest - _now().millisecondsSinceEpoch);
      _timer = Timer(Duration(milliseconds: wait), () => unawaited(pump()));
    }
  }

  /// Returns true when the row left the queue (sent or permanently failed).
  Future<bool> _sendOne(OutboxData r) async {
    final row = db.update(db.outbox)
      ..where((t) => t.clientMsgId.equals(r.clientMsgId));
    await row.write(const OutboxCompanion(status: Value('sending')));
    await store.setEchoStatus(r.clientMsgId, 'sending');
    final body = MessageBody.fromCache(r.payload);
    try {
      final sealed = await seal(r.chatId, body);
      final res = await api.post<Map<String, dynamic>>(
        '/v1/conversations/${r.chatId}/messages',
        body: {
          'ciphertext': sealed.ciphertext,
          'nonce': sealed.nonce,
          'client_msg_id': r.clientMsgId,
          'device_id': ?deviceId,
        },
      );
      final m = MessageView.fromJson(res);
      // Keep our readable copy for E2EE messages we just sent.
      await store.upsertMessages([m]);
      await _keepBody(m.id, body);
      await (db.delete(
        db.outbox,
      )..where((t) => t.clientMsgId.equals(r.clientMsgId))).go();
      return true;
    } on SealError catch (e) {
      await _fail(r, e.message);
      return true;
    } on Object catch (raw) {
      final e = ApiError.from(raw);
      final transient =
          e.isNetwork ||
          e.isRateLimited ||
          (e.status ?? 0) >= 500 ||
          e.isUnauthorized;
      if (!transient) {
        await _fail(r, e.message);
        return true;
      }
      final attempts = r.attempts + 1;
      final delay = e.retryAfter?.inMilliseconds ?? backoffMs(attempts);
      await row.write(
        OutboxCompanion(
          status: const Value('queued'),
          attempts: Value(attempts),
          nextAttemptAt: Value(_now().millisecondsSinceEpoch + delay),
          error: Value(e.message),
        ),
      );
      await store.setEchoStatus(r.clientMsgId, 'queued');
      AppLog.info('outbox', 'retry in ${delay}ms (${e.code})');
      return false;
    }
  }

  Future<void> _keepBody(String messageId, MessageBody body) async {
    final existing = await store.message(messageId);
    if (existing == null) return;
    final cached = existing.body == null
        ? null
        : MessageBody.fromCache(existing.body!);
    if (cached != null && cached.state == BodyState.ok) return;
    await (db.update(db.messages)..where((t) => t.id.equals(messageId))).write(
      MessagesCompanion(body: Value(body.toCache())),
    );
  }

  Future<void> _fail(OutboxData r, String message) async {
    await (db.update(
      db.outbox,
    )..where((t) => t.clientMsgId.equals(r.clientMsgId))).write(
      OutboxCompanion(status: const Value('failed'), error: Value(message)),
    );
    await store.setEchoStatus(r.clientMsgId, 'failed');
    AppLog.warn('outbox', 'failed: $message');
  }

  /// 1s, 2s, 4s … capped at 60s.
  static int backoffMs(int attempt) =>
      min(60000, 1000 * pow(2, min(attempt - 1, 6)).toInt());

  void dispose() {
    _disposed = true;
    _timer?.cancel();
  }
}
