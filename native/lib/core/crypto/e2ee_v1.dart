/// Mercury E2EE v1, a byte-for-byte port of the web client's `src/lib/e2e.ts`.
///
/// - Identity: one P-256 ECDH key pair per account. Public half is SPKI DER
///   (base64url); key id = first 16 bytes of SHA-256(SPKI) in hex.
/// - Backup: PKCS#8 private key, AES-256-GCM under PBKDF2-SHA256(password).
/// - Message: body JSON AES-256-GCM under a random 256-bit message key; the
///   key is wrapped for each member with AES-256-GCM under
///   HKDF-SHA256(ECDH(me, them), salt = sorted "keyIdA:keyIdB",
///   info = "mercury-e2e-v1").
///
/// This is not the Signal protocol and has no forward secrecy.
library;

import 'dart:convert';
import 'dart:isolate';
import 'dart:math';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';
import 'package:pointycastle/export.dart' as pc;

const _info = 'mercury-e2e-v1';
const backupIterations = 600000;

final _curve = pc.ECCurve_prime256v1();
final _aes = AesGcm.with256bits(nonceLength: 12);

/* ---------- encoding ---------- */

String b64u(List<int> bytes) => base64Url.encode(bytes).replaceAll('=', '');

Uint8List unb64u(String s) {
  final pad = (4 - s.length % 4) % 4;
  return base64Url.decode(
    s.replaceAll('+', '-').replaceAll('/', '_') + ('=' * pad),
  );
}

Uint8List randomBytes(int n) {
  final r = Random.secure();
  return Uint8List.fromList(List<int>.generate(n, (_) => r.nextInt(256)));
}

String _hex(List<int> b) =>
    b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();

Uint8List _bigToBytes(BigInt v, int len) {
  final out = Uint8List(len);
  var x = v;
  for (var i = len - 1; i >= 0; i--) {
    out[i] = (x & BigInt.from(0xff)).toInt();
    x = x >> 8;
  }
  return out;
}

BigInt _bytesToBig(List<int> b) =>
    b.fold(BigInt.zero, (a, x) => (a << 8) | BigInt.from(x));

/* ---------- DER (just what P-256 SPKI / PKCS#8 need) ---------- */

final _spkiPrefix = Uint8List.fromList([
  0x30,
  0x59,
  0x30,
  0x13,
  0x06,
  0x07,
  0x2a,
  0x86,
  0x48,
  0xce,
  0x3d,
  0x02,
  0x01, //
  0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
]);

const _ecOid = [0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01];
const _p256Oid = [0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07];

class _Tlv {
  _Tlv(this.tag, this.value);
  final int tag;
  final Uint8List value;
}

List<_Tlv> _children(Uint8List d) {
  final out = <_Tlv>[];
  var i = 0;
  while (i < d.length) {
    final tag = d[i++];
    var len = d[i++];
    if (len & 0x80 != 0) {
      final n = len & 0x7f;
      if (n == 0 || n > 3) throw const FormatException('bad DER length');
      len = 0;
      for (var k = 0; k < n; k++) {
        len = (len << 8) | d[i++];
      }
    }
    if (i + len > d.length) throw const FormatException('truncated DER');
    out.add(_Tlv(tag, Uint8List.sublistView(d, i, i + len)));
    i += len;
  }
  return out;
}

bool _eq(List<int> a, List<int> b) {
  if (a.length != b.length) return false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

Uint8List _der(int tag, List<int> body) {
  final len = body.length;
  final l = len < 0x80
      ? [len]
      : (len < 0x100 ? [0x81, len] : [0x82, len >> 8, len & 0xff]);
  return Uint8List.fromList([tag, ...l, ...body]);
}

/// Uncompressed point (65 bytes) from an SPKI.
Uint8List pointFromSpki(Uint8List spki) {
  if (spki.length == 91 &&
      _eq(Uint8List.sublistView(spki, 0, 26), _spkiPrefix)) {
    return Uint8List.sublistView(spki, 26);
  }
  final top = _children(spki);
  if (top.length != 1 || top.first.tag != 0x30) {
    throw const FormatException('bad SPKI');
  }
  final parts = _children(top.first.value);
  final alg = _children(parts[0].value);
  if (!_eq(alg[0].value, _ecOid) || !_eq(alg[1].value, _p256Oid)) {
    throw const FormatException('not a P-256 key');
  }
  final bits = parts[1].value;
  if (bits.first != 0 || bits.length != 66 || bits[1] != 4) {
    throw const FormatException('bad EC point');
  }
  return Uint8List.sublistView(bits, 1);
}

Uint8List spkiFromPoint(Uint8List point) =>
    Uint8List.fromList([..._spkiPrefix, ...point]);

/// Private scalar d (32 bytes) from PKCS#8 (with or without the public key).
Uint8List scalarFromPkcs8(Uint8List pkcs8) {
  final top = _children(pkcs8);
  final parts = _children(top.first.value);
  final alg = _children(parts[1].value);
  if (!_eq(alg[0].value, _ecOid)) throw const FormatException('not an EC key');
  final ecPriv = _children(_children(parts[2].value).first.value);
  final d = ecPriv[1].value;
  if (d.length > 32) throw const FormatException('bad scalar');
  return d.length == 32
      ? Uint8List.fromList(d)
      : _bigToBytes(_bytesToBig(d), 32);
}

/// PKCS#8 in the same shape WebCrypto exports (includes the public key).
Uint8List pkcs8From(Uint8List d, Uint8List point) {
  final ecPrivateKey = _der(0x30, [
    ..._der(0x02, [1]),
    ..._der(0x04, d),
    ..._der(0xa1, _der(0x03, [0, ...point])),
  ]);
  return _der(0x30, [
    ..._der(0x02, [0]),
    ..._der(0x30, [..._der(0x06, _ecOid), ..._der(0x06, _p256Oid)]),
    ..._der(0x04, ecPrivateKey),
  ]);
}

/* ---------- keys ---------- */

class IdentityKey {
  IdentityKey._(this.d, this.point, this.spki, this.keyId);

  final Uint8List d;
  final Uint8List point;
  final String spki;
  final String keyId;

  static Future<IdentityKey> fromPkcs8(Uint8List pkcs8) async {
    final d = scalarFromPkcs8(pkcs8);
    final q = _curve.G * _bytesToBig(d);
    final point = Uint8List.fromList(q!.getEncoded(false));
    final spki = b64u(spkiFromPoint(point));
    return IdentityKey._(d, point, spki, await keyIdOf(spki));
  }

  static Future<IdentityKey> generate() async {
    final n = _curve.n;
    BigInt d;
    do {
      d = _bytesToBig(randomBytes(32));
    } while (d == BigInt.zero || d >= n);
    return fromPkcs8(
      pkcs8From(
        _bigToBytes(d, 32),
        Uint8List.fromList((_curve.G * d)!.getEncoded(false)),
      ),
    );
  }

  Uint8List get pkcs8 => pkcs8From(d, point);

  /// Raw ECDH shared secret (x coordinate, 32 bytes) like WebCrypto deriveBits(256).
  Uint8List sharedSecret(Uint8List peerPoint) {
    final q = _curve.curve.decodePoint(peerPoint);
    if (q == null || q.isInfinity) throw const FormatException('bad peer key');
    final s = (q * _bytesToBig(d))!;
    if (s.isInfinity) throw const FormatException('bad shared point');
    return _bigToBytes(s.x!.toBigInteger()!, 32);
  }
}

class PeerKey {
  PeerKey(this.keyId, this.spki) : point = pointFromSpki(unb64u(spki));
  final String keyId;
  final String spki;
  final Uint8List point;
}

Future<String> keyIdOf(String spki) async {
  final h = await Sha256().hash(unb64u(spki));
  return _hex(h.bytes).substring(0, 32);
}

/// Validates that a server-supplied key id matches its bytes.
Future<PeerKey?> trustedPeer(String keyId, String spki) async {
  try {
    if (await keyIdOf(spki) != keyId) return null;
    return PeerKey(keyId, spki);
  } on Object {
    return null;
  }
}

final _pairCache = <String, SecretKey>{};

Future<SecretKey> pairKey(IdentityKey me, PeerKey peer) async {
  final id = '${me.keyId}:${peer.keyId}';
  final hit = _pairCache[id];
  if (hit != null) return hit;
  final bits = me.sharedSecret(peer.point);
  final ids = [me.keyId, peer.keyId]..sort();
  final k = await Hkdf(hmac: Hmac.sha256(), outputLength: 32).deriveKey(
    secretKey: SecretKey(bits),
    nonce: utf8.encode(ids.join(':')),
    info: utf8.encode(_info),
  );
  // Materialise the bytes once so later uses are cheap.
  final key = SecretKeyData(await k.extractBytes());
  _pairCache[id] = key;
  return key;
}

void clearPairCache() => _pairCache.clear();

/* ---------- AES-GCM in WebCrypto layout (ciphertext || 16-byte tag) ---------- */

Future<Uint8List> gcmEncrypt(
  SecretKey key,
  List<int> iv,
  List<int> plain,
) async {
  final box = await _aes.encrypt(plain, secretKey: key, nonce: iv);
  return Uint8List.fromList([...box.cipherText, ...box.mac.bytes]);
}

Future<Uint8List> gcmDecrypt(
  SecretKey key,
  List<int> iv,
  List<int> data,
) async {
  if (data.length < 16) throw const FormatException('ciphertext too short');
  final ct = data.sublist(0, data.length - 16);
  final tag = data.sublist(data.length - 16);
  final out = await _aes.decrypt(
    SecretBox(ct, nonce: iv, mac: Mac(tag)),
    secretKey: key,
  );
  return Uint8List.fromList(out);
}

/* ---------- password backup ---------- */

class KeyBackup {
  KeyBackup({
    required this.iter,
    required this.salt,
    required this.iv,
    required this.ct,
  });
  factory KeyBackup.fromJson(Map<String, dynamic> j) => KeyBackup(
    iter: (j['iter'] as num).toInt(),
    salt: j['salt'] as String,
    iv: j['iv'] as String,
    ct: j['ct'] as String,
  );
  final int iter;
  final String salt;
  final String iv;
  final String ct;

  Map<String, dynamic> toJson() => {
    'v': 1,
    'kdf': 'pbkdf2-sha256',
    'iter': iter,
    'salt': salt,
    'iv': iv,
    'ct': ct,
  };
}

Future<List<int>> _pbkdf2(String password, List<int> salt, int iter) async {
  // Runs off the UI thread: 600k rounds take a few seconds in pure Dart.
  return Isolate.run(() async {
    final k = await Pbkdf2(
      macAlgorithm: Hmac.sha256(),
      iterations: iter,
      bits: 256,
    ).deriveKeyFromPassword(password: password, nonce: salt);
    return k.extractBytes();
  });
}

Future<KeyBackup> wrapBackup(
  Uint8List pkcs8,
  String password, {
  int iter = backupIterations,
}) async {
  final salt = randomBytes(16);
  final iv = randomBytes(12);
  final k = SecretKey(await _pbkdf2(password, salt, iter));
  final ct = await gcmEncrypt(k, iv, pkcs8);
  return KeyBackup(iter: iter, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct));
}

/// Throws when the password doesn't open the backup.
Future<Uint8List> unwrapBackup(KeyBackup b, String password) async {
  final k = SecretKey(await _pbkdf2(password, unb64u(b.salt), b.iter));
  return gcmDecrypt(k, unb64u(b.iv), unb64u(b.ct));
}

/* ---------- messages ---------- */

class OpenedBody {
  OpenedBody(this.inner, this.replyTo, this.mentions);

  /// `{text, attachments, kind}` exactly as the sender encrypted it.
  final Map<String, dynamic> inner;
  final String? replyTo;
  final List<String> mentions;
}

class E2eError implements Exception {
  E2eError(this.reason);
  final String reason;
  @override
  String toString() => 'E2eError($reason)';
}

/// Encrypts [body] for [members] (user id → key; must include me).
/// Returns the outer ciphertext string stored on the server.
Future<String> encryptBody({
  required IdentityKey me,
  required Map<String, PeerKey> members,
  String? text,
  List<Map<String, dynamic>>? attachments,
  String? replyTo,
  List<String> mentions = const [],
}) async {
  final mk = randomBytes(32);
  final mKey = SecretKey(mk);
  final iv = randomBytes(12);
  final inner = <String, dynamic>{
    'text': ?text,
    'attachments': ?attachments,
    'kind': 'text',
  };
  final ct = await gcmEncrypt(mKey, iv, utf8.encode(jsonEncode(inner)));
  final keys = <String, dynamic>{};
  for (final e in members.entries) {
    final wiv = randomBytes(12);
    final w = await gcmEncrypt(await pairKey(me, e.value), wiv, mk);
    keys[e.key] = {'k': e.value.keyId, 'iv': b64u(wiv), 'w': b64u(w)};
  }
  return jsonEncode({
    'kind': 'e2e',
    'reply_to': replyTo,
    'mentions': mentions,
    'e2e': {
      'v': 1,
      'sk': me.keyId,
      'iv': b64u(iv),
      'ct': b64u(ct),
      'keys': keys,
    },
  });
}

/// Opens an outer envelope as [myUserId]. [sender] must be the sender's
/// current key (the web client also refuses older sender keys).
Future<OpenedBody> decryptBody({
  required Map<String, dynamic> outer,
  required String myUserId,
  required IdentityKey me,
  required PeerKey sender,
}) async {
  final e = outer['e2e'];
  if (e is! Map) throw E2eError('malformed');
  final slot = (e['keys'] as Map?)?[myUserId];
  if (slot is! Map || slot['k'] != me.keyId) throw E2eError('not for this key');
  if (sender.keyId != e['sk']) throw E2eError('sender key changed');
  final mk = await gcmDecrypt(
    await pairKey(me, sender),
    unb64u(slot['iv'] as String),
    unb64u(slot['w'] as String),
  );
  final pt = await gcmDecrypt(
    SecretKey(mk),
    unb64u(e['iv'] as String),
    unb64u(e['ct'] as String),
  );
  final inner = (jsonDecode(utf8.decode(pt)) as Map).cast<String, dynamic>();
  return OpenedBody(
    inner,
    outer['reply_to'] as String?,
    ((outer['mentions'] as List?) ?? const []).whereType<String>().toList(),
  );
}

/// Short human-checkable code for two keys (same on both sides).
Future<String> safetyCode(String a, String b) async {
  final ids = [a, b]..sort();
  final h = (await Sha256().hash(utf8.encode(ids.join('|')))).bytes;
  final groups = <String>[];
  for (var i = 0; i < 12; i += 2) {
    groups.add((((h[i] << 8) | h[i + 1]) % 100000).toString().padLeft(5, '0'));
  }
  return groups.join(' ');
}
