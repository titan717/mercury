import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Thin wrapper so tests can swap the keychain for memory.
abstract class SecureStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

class KeychainStore implements SecureStore {
  KeychainStore()
    : _s = const FlutterSecureStorage(
        aOptions: AndroidOptions(),
        iOptions: IOSOptions(
          accessibility: KeychainAccessibility.first_unlock_this_device,
        ),
        mOptions: MacOsOptions(
          accessibility: KeychainAccessibility.first_unlock_this_device,
        ),
      );

  final FlutterSecureStorage _s;

  @override
  Future<String?> read(String key) async {
    try {
      return await _s.read(key: key);
    } on Object {
      // Corrupt keystore (e.g. restored backup) behaves like "signed out".
      return null;
    }
  }

  @override
  Future<void> write(String key, String value) =>
      _s.write(key: key, value: value);

  @override
  Future<void> delete(String key) async {
    try {
      await _s.delete(key: key);
    } on Object {
      // ignore
    }
  }
}

class MemoryStore implements SecureStore {
  final Map<String, String> data = {};
  @override
  Future<String?> read(String key) async => data[key];
  @override
  Future<void> write(String key, String value) async => data[key] = value;
  @override
  Future<void> delete(String key) async => data.remove(key);
}

abstract final class SecureKeys {
  static const token = 'mercury.session.token';
  static const deviceId = 'mercury.session.device';
  static const user = 'mercury.session.user';
  static const e2ePrivate = 'mercury.e2e.pkcs8';
}
