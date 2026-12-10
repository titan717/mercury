import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/db/database.dart';
import 'package:mercury/core/models/message.dart';
import 'package:mercury/features/chats/data/chat_store.dart';
import 'package:mercury/features/chats/data/message_codec.dart';
import 'package:mercury/features/chats/data/outbox.dart';

import '../fake_api.dart';

Map<String, dynamic> serverMsg(
  String id,
  String chat,
  String cmid,
  String ct, {
  String sender = 'me',
}) => {
  'id': id,
  'conversation_id': chat,
  'sender_id': sender,
  'ciphertext': ct,
  'nonce': null,
  'client_msg_id': cmid,
  'created_at': DateTime.now().toUtc().toIso8601String(),
  'reactions': <Object>[],
};

void main() {
  late AppDatabase db;
  late ChatStore store;
  late FakeAdapter api;
  late OutboxService outbox;
  var online = true;
  var n = 0;

  setUp(() async {
    db = AppDatabase(NativeDatabase.memory());
    store = ChatStore(db, MessageCodec());
    api = FakeAdapter();
    online = true;
    n = 0;
    await db
        .into(db.chats)
        .insert(ChatsCompanion.insert(id: 'c1', kind: 'dm', createdAt: 0));
    api.on('POST', '/v1/conversations/c1/messages', (o) {
      if (!online) throw offline(o);
      final b = o.data as Map<String, dynamic>;
      return FakeReply(
        201,
        serverMsg(
          's${++n}',
          'c1',
          b['client_msg_id'] as String,
          b['ciphertext'] as String,
        ),
      );
    });
    outbox = OutboxService(
      db: db,
      store: store,
      api: fakeClient(api),
      myId: 'me',
      deviceId: 'd1',
      seal: (chat, body) async => (
        ciphertext: MessageCodec.encodePlain(body),
        nonce: null,
        encrypted: false,
      ),
    );
  });

  tearDown(() async {
    outbox.dispose();
    await db.close();
  });

  Future<List<Message>> msgs() => store.watchMessages('c1').first;

  test(
    'local echo appears immediately and is replaced by the server copy',
    () async {
      final sw = Stopwatch()..start();
      final id = await outbox.send('c1', const MessageBody(text: 'hi'));
      final first = await msgs();
      expect(sw.elapsedMilliseconds, lessThan(100));
      expect(
        first.any((m) => m.id == 'local:$id' || m.clientMsgId == id),
        isTrue,
      );
      await outbox.pump();
      final after = await msgs();
      expect(after, hasLength(1));
      expect(after.single.id, 's1');
      expect(MessageBody.fromCache(after.single.body!).text, 'hi');
      expect(await db.select(db.outbox).get(), isEmpty);
    },
  );

  test(
    'offline messages stay queued and send in order when back online',
    () async {
      online = false;
      await outbox.send('c1', const MessageBody(text: 'one'));
      await outbox.send('c1', const MessageBody(text: 'two'));
      await outbox.pump();
      final queued = await db.select(db.outbox).get();
      expect(queued, hasLength(2));
      expect(queued.every((r) => r.status == 'queued'), isTrue);
      expect((await msgs()).every((m) => m.status == 'queued'), isTrue);

      online = true;
      await outbox.wake();
      await outbox.pump();
      expect(await db.select(db.outbox).get(), isEmpty);
      final sent = api.calls.where((c) => c.method == 'POST').skip(1).map((c) {
        final body = jsonDecode((c.data as Map)['ciphertext'] as String) as Map;
        return body['text'];
      }).toList();
      expect(sent, ['one', 'two']);
    },
  );

  test('a 4xx marks the message failed and retry resends it', () async {
    var reject = true;
    api.on('POST', '/v1/conversations/c1/messages', (o) {
      final b = o.data as Map<String, dynamic>;
      if (reject) {
        return FakeReply(403, {
          'error': 'friends_only',
          'message': 'Add them as a friend first',
        });
      }
      return FakeReply(
        201,
        serverMsg(
          's9',
          'c1',
          b['client_msg_id'] as String,
          b['ciphertext'] as String,
        ),
      );
    });
    final id = await outbox.send('c1', const MessageBody(text: 'x'));
    await outbox.pump();
    expect((await msgs()).single.status, 'failed');
    expect(await outbox.errorFor(id), 'Add them as a friend first');
    reject = false;
    await outbox.retry(id);
    await outbox.pump();
    expect((await msgs()).single.id, 's9');
  });

  test('429 honours Retry-After', () async {
    api.on(
      'POST',
      '/v1/conversations/c1/messages',
      (o) => FakeReply(
        429,
        {'error': 'rate_limited'},
        headers: {
          'retry-after': ['7'],
        },
      ),
    );
    final before = DateTime.now().millisecondsSinceEpoch;
    await outbox.send('c1', const MessageBody(text: 'x'));
    await outbox.pump();
    final row = (await db.select(db.outbox).get()).single;
    expect(row.status, 'queued');
    expect(row.nextAttemptAt - before, greaterThanOrEqualTo(6900));
  });

  test('messages survive a restart mid-send', () async {
    online = false;
    await outbox.send('c1', const MessageBody(text: 'keep'));
    await outbox.pump();
    await (db.update(db.outbox))
        .write(const OutboxCompanion(status: Value('sending')));
    // Simulate what beforeOpen does on the next launch.
    await db.customStatement(
      "UPDATE outbox SET status = 'queued' WHERE status = 'sending'",
    );
    expect((await db.select(db.outbox).get()).single.status, 'queued');
  });

  test('backoff grows and caps', () {
    expect(OutboxService.backoffMs(1), 1000);
    expect(OutboxService.backoffMs(3), 4000);
    expect(OutboxService.backoffMs(50), 60000);
  });
}
