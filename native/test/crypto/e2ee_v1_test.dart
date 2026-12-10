import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/crypto/e2ee_v1.dart';

/// Interop with the web client. Fixtures come from `tool/e2e_web.mjs gen`
/// (WebCrypto). The last test writes Dart-made envelopes to
/// `build/e2e_dart.json`, which CI opens with `tool/e2e_web.mjs verify`.
void main() {
  final fx = jsonDecode(
    File('test/fixtures/e2e_v1.json').readAsStringSync(),
  ) as Map<String, dynamic>;
  final users = {
    for (final u in (fx['users'] as List).cast<Map<String, dynamic>>())
      u['id'] as String: u,
  };

  Future<IdentityKey> identity(String id) async =>
      IdentityKey.fromPkcs8(unb64u(users[id]!['pkcs8'] as String));
  PeerKey peer(String id) =>
      PeerKey(users[id]!['keyId'] as String, users[id]!['spki'] as String);

  test('key ids and public keys match WebCrypto', () async {
    for (final u in users.values) {
      expect(await keyIdOf(u['spki'] as String), u['keyId']);
      final k = await IdentityKey.fromPkcs8(unb64u(u['pkcs8'] as String));
      expect(k.spki, u['spki']);
      expect(k.keyId, u['keyId']);
      // Our PKCS#8 matches the WebCrypto export byte for byte.
      expect(b64u(k.pkcs8), u['pkcs8']);
    }
  });

  test('password backup made by the web opens in Dart', () async {
    final u = users['alice']!;
    final pkcs8 = await unwrapBackup(
      KeyBackup.fromJson((u['backup'] as Map).cast()),
      u['password'] as String,
    );
    expect(b64u(pkcs8), u['pkcs8']);
  });

  test('wrong password fails', () async {
    final u = users['alice']!;
    expect(
      () =>
          unwrapBackup(KeyBackup.fromJson((u['backup'] as Map).cast()), 'nope'),
      throwsA(anything),
    );
  });

  test('600k-round web backup opens', () async {
    final u = users['alice']!;
    final pkcs8 = await unwrapBackup(
      KeyBackup.fromJson((fx['alice_backup_600k'] as Map).cast()),
      u['password'] as String,
    );
    expect(b64u(pkcs8), u['pkcs8']);
  }, timeout: const Timeout(Duration(minutes: 2)));

  test('web envelopes open for every reader and not for others', () async {
    for (final m in (fx['messages'] as List).cast<Map<String, dynamic>>()) {
      final outer = (jsonDecode(m['outer'] as String) as Map)
          .cast<String, dynamic>();
      final expected = (m['expect'] as Map).cast<String, dynamic>();
      for (final r in (m['readers'] as List).cast<String>()) {
        final o = await decryptBody(
          outer: outer,
          myUserId: r,
          me: await identity(r),
          sender: peer(m['sender'] as String),
        );
        expect(o.inner['text'], expected['text']);
        expect(o.replyTo, expected['reply_to']);
        if (expected['attachments'] != null) {
          expect(o.inner['attachments'], expected['attachments']);
        }
        if (expected['mentions'] != null) {
          expect(o.mentions, expected['mentions']);
        }
      }
      for (final r in (m['not'] as List).cast<String>()) {
        expect(
          () async => decryptBody(
            outer: outer,
            myUserId: r,
            me: await identity(r),
            sender: peer(m['sender'] as String),
          ),
          throwsA(isA<E2eError>()),
        );
      }
    }
  });

  test('tampered ciphertext is rejected', () async {
    final m = (fx['messages'] as List).first as Map<String, dynamic>;
    final outer = (jsonDecode(m['outer'] as String) as Map)
        .cast<String, dynamic>();
    final e = (outer['e2e'] as Map).cast<String, dynamic>();
    final ct = unb64u(e['ct'] as String);
    ct[0] ^= 1;
    e['ct'] = b64u(ct);
    outer['e2e'] = e;
    expect(
      () async => decryptBody(
        outer: outer,
        myUserId: 'bob',
        me: await identity('bob'),
        sender: peer('alice'),
      ),
      throwsA(anything),
    );
  });

  test('wrong sender key is refused', () async {
    final m = (fx['messages'] as List).first as Map<String, dynamic>;
    final outer = (jsonDecode(m['outer'] as String) as Map)
        .cast<String, dynamic>();
    expect(
      () async => decryptBody(
        outer: outer,
        myUserId: 'bob',
        me: await identity('bob'),
        sender: peer('carol'),
      ),
      throwsA(isA<E2eError>()),
    );
  });

  test('safety code matches the web', () async {
    final s = (fx['safety'] as Map).cast<String, dynamic>();
    expect(await safetyCode(s['a'] as String, s['b'] as String), s['code']);
    expect(await safetyCode(s['b'] as String, s['a'] as String), s['code']);
  });

  test('trustedPeer rejects a key id that does not match', () async {
    expect(
      await trustedPeer('00' * 16, users['bob']!['spki'] as String),
      isNull,
    );
    expect(
      await trustedPeer(
        users['bob']!['keyId'] as String,
        users['bob']!['spki'] as String,
      ),
      isNotNull,
    );
  });

  test('Dart envelopes round-trip and are written for the web check', () async {
    final dave = await IdentityKey.generate();
    final daveBackup = await wrapBackup(
      dave.pkcs8,
      'dave-password',
      iter: 1000,
    );
    final alice = await identity('alice');
    final davePeer = PeerKey(dave.keyId, dave.spki);
    final dm = await encryptBody(
      me: dave,
      members: {'dave': davePeer, 'alice': peer('alice')},
      text: 'Hello from Dart 🔐 ✓',
      replyTo: 'parent-1',
      mentions: ['alice'],
    );
    final fromAlice = await encryptBody(
      me: alice,
      members: {'alice': peer('alice'), 'dave': davePeer, 'bob': peer('bob')},
      text: 'Alice via Dart',
    );
    // Dart can read its own output.
    final o = await decryptBody(
      outer: (jsonDecode(dm) as Map).cast(),
      myUserId: 'alice',
      me: alice,
      sender: davePeer,
    );
    expect(o.inner['text'], 'Hello from Dart 🔐 ✓');
    expect(o.replyTo, 'parent-1');
    final o2 = await decryptBody(
      outer: (jsonDecode(fromAlice) as Map).cast(),
      myUserId: 'dave',
      me: dave,
      sender: peer('alice'),
    );
    expect(o2.inner['text'], 'Alice via Dart');

    final out = {
      'users': [
        {
          'id': 'dave',
          'spki': dave.spki,
          'keyId': dave.keyId,
          'password': 'dave-password',
          'backup': daveBackup.toJson(),
        },
        users['alice'],
        users['bob'],
      ],
      'messages': [
        {
          'sender': 'dave',
          'outer': dm,
          'readers': ['dave', 'alice'],
          'expect': {'text': 'Hello from Dart 🔐 ✓', 'reply_to': 'parent-1'},
        },
        {
          'sender': 'alice',
          'outer': fromAlice,
          'readers': ['alice', 'dave', 'bob'],
          'expect': {'text': 'Alice via Dart', 'reply_to': null},
        },
      ],
      'safety': {
        'a': dave.spki,
        'b': users['bob']!['spki'],
        'code': await safetyCode(dave.spki, users['bob']!['spki'] as String),
      },
    };
    Directory('build').createSync(recursive: true);
    File('build/e2e_dart.json').writeAsStringSync(jsonEncode(out));
  });
}
