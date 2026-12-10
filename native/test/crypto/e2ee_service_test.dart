import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/crypto/e2ee_v1.dart';
import 'package:mercury/core/models/message.dart';
import 'package:mercury/core/storage/secure_store.dart';
import 'package:mercury/features/e2ee/e2ee_service.dart';

import '../fake_api.dart';

void main() {
  final fx = jsonDecode(
    File('test/fixtures/e2e_v1.json').readAsStringSync(),
  ) as Map<String, dynamic>;
  final users = {
    for (final u in (fx['users'] as List).cast<Map<String, dynamic>>())
      u['id'] as String: u,
  };

  FakeAdapter serverFor(String me, {bool hasKey = true}) {
    final api = FakeAdapter();
    final u = users[me]!;
    api.on(
      'GET',
      '/v1/me/e2e',
      (_) => hasKey
          ? {
              'key_id': u['keyId'],
              'public_key': u['spki'],
              'backup': u['backup'],
            }
          : FakeReply(404, {'error': 'not_found'}),
    );
    api.on(
      'PUT',
      '/v1/me/e2e',
      (o) => {'ok': true, 'key_id': (o.data as Map)['key_id']},
    );
    api.on('GET', '/v1/keys', (o) {
      final ids = (o.queryParameters['user_ids'] as String).split(',');
      return {
        'keys': [
          for (final id in ids)
            if (users[id] != null)
              {
                'user_id': id,
                'key_id': users[id]!['keyId'],
                'public_key': users[id]!['spki'],
              },
        ],
      };
    });
    return api;
  }

  test(
    'password unlock opens the web backup and keeps the key on device',
    () async {
      final store = MemoryStore();
      final s = E2eeService(
        api: fakeClient(serverFor('alice')),
        store: store,
        userId: 'alice',
      );
      await s.init();
      expect(s.state.value, E2eState.needsPassword);
      expect(
        await s.unlockWithPassword(users['alice']!['password'] as String),
        'ready',
      );
      expect(s.state.value, E2eState.ready);
      expect(s.identity!.keyId, users['alice']!['keyId']);

      // Next launch: no password needed.
      final again = E2eeService(
        api: fakeClient(serverFor('alice')),
        store: store,
        userId: 'alice',
      );
      await again.init();
      expect(again.state.value, E2eState.ready);
    },
  );

  test('account with no key yet (Google-only) shows not set up', () async {
    final s = E2eeService(
      api: fakeClient(serverFor('alice', hasKey: false)),
      store: MemoryStore(),
      userId: 'alice',
    );
    await s.init();
    expect(s.state.value, E2eState.notSetUp);
    expect(
      await s.seal(const MessageBody(text: 'x'), ['alice', 'bob']),
      isNull,
    );
  });

  test('first password sign-in creates and publishes a key', () async {
    final api = serverFor('alice', hasKey: false);
    final s = E2eeService(
      api: fakeClient(api),
      store: MemoryStore(),
      userId: 'alice',
    );
    await s.init();
    expect(await s.unlockWithPassword('pw-for-new-key'), 'created');
    final put = api.calls.firstWhere((c) => c.method == 'PUT');
    final body = put.data as Map<String, dynamic>;
    expect(await keyIdOf(body['public_key'] as String), body['key_id']);
    expect((body['backup'] as Map)['iter'], backupIterations);
  }, timeout: const Timeout(Duration(minutes: 2)));

  test('sealed DM opens for the other member; chats with a keyless member stay plain', () async {
    final alice = E2eeService(
      api: fakeClient(serverFor('alice')),
      store: MemoryStore(),
      userId: 'alice',
    );
    await alice.unlockWithPassword(users['alice']!['password'] as String);
    final bob = E2eeService(
      api: fakeClient(serverFor('bob')),
      store: MemoryStore(),
      userId: 'bob',
    );
    await bob.unlockWithPassword(users['bob']!['password'] as String);

    final ct = await alice.seal(
      const MessageBody(text: 'hi bob', replyTo: 'r1'),
      ['alice', 'bob'],
      mentions: ['bob'],
    );
    expect(ct, isNotNull);
    final outer = (jsonDecode(ct!) as Map).cast<String, dynamic>();
    expect(outer['kind'], 'e2e');
    expect(outer['reply_to'], 'r1');
    expect(outer['mentions'], ['bob']);
    expect(ct.contains('hi bob'), isFalse);
    expect((await bob.open(outer, 'alice'))!['text'], 'hi bob');

    expect(
      await alice.seal(const MessageBody(text: 'x'), ['alice', 'nokey-user']),
      isNull,
    );
  });
}
