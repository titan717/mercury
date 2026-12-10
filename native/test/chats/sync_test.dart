import 'dart:convert';

import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/db/database.dart';
import 'package:mercury/core/models/message.dart';
import 'package:mercury/core/realtime/realtime_client.dart';
import 'package:mercury/features/chats/data/chat_store.dart';
import 'package:mercury/features/chats/data/message_codec.dart';
import 'package:mercury/features/chats/data/sync_engine.dart';

import '../fake_api.dart';

Map<String, dynamic> msg(
  String id,
  String text, {
  String sender = 'bob',
  String chat = 'c1',
  String? cmid,
  int min = 0,
}) => {
  'id': id,
  'conversation_id': chat,
  'sender_id': sender,
  'ciphertext': jsonEncode({'text': text}),
  'nonce': null,
  'client_msg_id': cmid,
  'created_at': DateTime.utc(2026, 12, 10, 10, min).toIso8601String(),
  'reactions': <Object>[],
};

Map<String, dynamic> conv(
  String id, {
  List<Map<String, dynamic>>? last,
  int unread = 0,
}) => {
  'id': id,
  'kind': 'dm',
  'title': null,
  'members': [
    {'id': 'me', 'username': 'me'},
    {'id': 'bob', 'username': 'bob', 'display_name': 'Bob'},
  ],
  'last_message': last?.first,
  'unread_count': unread,
  'created_at': '2026-12-01T00:00:00Z',
};

void main() {
  late AppDatabase db;
  late ChatStore store;
  late FakeAdapter api;
  late SyncEngine sync;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    store = ChatStore(db, MessageCodec());
    api = FakeAdapter();
    final client = fakeClient(api);
    sync = SyncEngine(
      api: client,
      store: store,
      rt: RealtimeClient(api: client, token: () => 't'),
      myId: 'me',
    );
  });

  tearDown(() => db.close());

  test('chat list load stores chats, members, users and previews', () async {
    api.on(
      'GET',
      '/v1/conversations',
      (_) => [
        conv('c1', last: [msg('m1', 'hello there')], unread: 2),
      ],
    );
    await sync.refreshChats();
    final chats = await store.watchChats().first;
    expect(chats.single.lastPreview, 'hello there');
    expect(chats.single.unread, 2);
    expect(await store.memberIds('c1'), containsAll(['me', 'bob']));
    expect((await store.user('bob'))!.displayName, 'Bob');
  });

  test('chats removed on the server are removed locally', () async {
    api.on('GET', '/v1/conversations', (_) => [conv('c1'), conv('c2')]);
    await sync.refreshChats();
    api.on('GET', '/v1/conversations', (_) => [conv('c2')]);
    await sync.refreshChats();
    expect((await store.watchChats().first).map((c) => c.id), ['c2']);
  });

  test(
    'live msg.new bumps unread and preview; own messages do not bump unread',
    () async {
      api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
      await sync.refreshChats();
      await sync.handle({'t': 'msg.new', 'message': msg('m1', 'yo', min: 1)});
      await sync.handle({
        't': 'msg.new',
        'message': msg('m1', 'yo', min: 1),
      }); // duplicate
      await sync.handle({
        't': 'msg.new',
        'message': msg('m2', 'mine', sender: 'me', min: 2),
      });
      final c = (await store.watchChats().first).single;
      expect(c.unread, 1);
      expect(c.lastPreview, 'mine');
      expect(await store.messageCount('c1'), 2);
    },
  );

  test('server copy replaces the local echo with the same client id', () async {
    api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
    await sync.refreshChats();
    await store.insertEcho(
      clientMsgId: 'cm1',
      chatId: 'c1',
      senderId: 'me',
      body: const MessageBody(text: 'hey'),
      at: DateTime.now(),
      encrypted: false,
    );
    await sync.handle({
      't': 'msg.new',
      'message': msg('m9', 'hey', sender: 'me', cmid: 'cm1'),
    });
    final list = await store.watchMessages('c1').first;
    expect(list.map((m) => m.id), ['m9']);
  });

  test('msg.update edits and deletes in place', () async {
    api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
    await sync.refreshChats();
    await sync.handle({'t': 'msg.new', 'message': msg('m1', 'v1')});
    await sync.handle({
      't': 'msg.update',
      'message': {
        ...msg('m1', 'v2'),
        'edited_at': '2026-12-10T11:00:00Z',
        'reactions': [
          {
            'emoji': '👍',
            'user_ids': ['me'],
          },
        ],
      },
    });
    final m = (await store.watchMessages('c1').first).single;
    expect(MessageBody.fromCache(m.body!).text, 'v2');
    expect(m.editedAt, isNotNull);
    expect(m.reactions, contains('👍'));
  });

  test(
    'catch-up asks for messages since the newest one and merges the batch',
    () async {
      api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
      await sync.refreshChats();
      await store.upsertMessages([
        MessageView.fromJson(msg('m1', 'a', min: 5)),
      ]);
      String? since;
      api.on('POST', '/v1/rt/frame', (o) {
        since = (o.data as Map)['since'] as String?;
        return {
          'frames': [
            {
              't': 'sync.batch',
              'messages': [msg('m2', 'b', min: 6), msg('m3', 'c', min: 7)],
            },
          ],
        };
      });
      await sync.catchUp();
      expect(since, DateTime.utc(2026, 12, 10, 10, 5).toIso8601String());
      expect(await store.messageCount('c1'), 3);
      expect((await store.watchChats().first).single.lastPreview, 'c');
    },
  );

  test('older pages load with a before cursor and stop at the end', () async {
    api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
    await sync.refreshChats();
    final pages = <String?>[];
    api.on('GET', '/v1/conversations/c1/messages', (o) {
      final before = o.queryParameters['before'] as String?;
      pages.add(before);
      if (before == null) {
        return [for (var i = 59; i >= 10; i--) msg('m$i', 't$i', min: i)];
      }
      return [for (var i = 9; i >= 0; i--) msg('m$i', 't$i', min: i)];
    });
    expect(await sync.loadPage('c1'), isTrue);
    expect(await sync.loadPage('c1', older: true), isFalse);
    expect(pages, [null, 'm10']);
    expect(await store.messageCount('c1'), 60);
    expect(sync.hasOlder('c1'), isFalse);
  });

  test('encrypted messages show as locked until a key is available', () async {
    api.on('GET', '/v1/conversations', (_) => [conv('c1')]);
    await sync.refreshChats();
    await sync.handle({
      't': 'msg.new',
      'message': {
        ...msg('m1', ''),
        'ciphertext': jsonEncode({'kind': 'e2e', 'v': 1, 'ct': 'xx'}),
      },
    });
    final m = (await store.watchMessages('c1').first).single;
    expect(m.encrypted, isTrue);
    expect(MessageBody.fromCache(m.body!).state, BodyState.locked);
    store.codec.decryptE2e = (env, sender) async => {'text': 'secret'};
    expect(await store.redecodeLocked(), 1);
    final opened = (await store.watchMessages('c1').first).single;
    expect(MessageBody.fromCache(opened.body!).text, 'secret');
  });

  test('realtime backoff grows to a 30s cap', () {
    expect(RealtimeClient.backoffMs(0), inInclusiveRange(375, 625));
    expect(RealtimeClient.backoffMs(20), inInclusiveRange(22500, 37500));
  });
}
