import 'dart:convert';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_error.dart';
import '../../../core/models/user.dart';
import '../../../core/storage/secure_store.dart';

class Session {
  const Session({
    required this.token,
    required this.deviceId,
    required this.user,
  });
  final String token;
  final String deviceId;
  final User user;

  Session copyWith({User? user}) =>
      Session(token: token, deviceId: deviceId, user: user ?? this.user);
}

/// Talks to `/v1/auth/*` and persists the session in the keychain.
class AuthRepository {
  AuthRepository(this._api, this._store);
  final ApiClient _api;
  final SecureStore _store;

  Session _parse(Map<String, dynamic> j, {String? fallbackToken}) {
    final token = (j['token'] as String?) ?? fallbackToken;
    if (token == null) {
      throw ApiError(
        code: 'no_token',
        message: 'The server did not return a session.',
      );
    }
    return Session(
      token: token,
      deviceId: (j['device_id'] as String?) ?? '',
      user: User.fromJson((j['user'] as Map).cast<String, dynamic>()),
    );
  }

  Future<Session?> loadStored() async {
    final token = await _store.read(SecureKeys.token);
    if (token == null || token.isEmpty) return null;
    final device = await _store.read(SecureKeys.deviceId) ?? '';
    final userRaw = await _store.read(SecureKeys.user);
    if (userRaw == null) return null;
    try {
      final user = User.fromJson(
        (jsonDecode(userRaw) as Map).cast<String, dynamic>(),
      );
      return Session(token: token, deviceId: device, user: user);
    } on Object {
      return null;
    }
  }

  Future<void> persist(Session s) async {
    await _store.write(SecureKeys.token, s.token);
    await _store.write(SecureKeys.deviceId, s.deviceId);
    await _store.write(SecureKeys.user, jsonEncode(s.user.toJson()));
  }

  Future<void> clear() async {
    await _store.delete(SecureKeys.token);
    await _store.delete(SecureKeys.deviceId);
    await _store.delete(SecureKeys.user);
  }

  /// Re-validates the stored token. Throws [ApiError] (401 = gone).
  Future<Session> refresh(Session current) async {
    final j = await _api.get<Map<String, dynamic>>(
      '/v1/auth/session',
      authHook: false,
    );
    return _parse(j, fallbackToken: current.token);
  }

  Future<Session> login(String identifier, String password) async {
    final j = await _api.post<Map<String, dynamic>>(
      '/v1/auth/login',
      body: {'identifier': identifier.trim(), 'password': password},
      authHook: false,
    );
    return _parse(j);
  }

  Future<Session> signup({
    required String username,
    required String password,
    required String email,
    String? displayName,
    String? birthday,
  }) async {
    final j = await _api.post<Map<String, dynamic>>(
      '/v1/auth/signup',
      body: {
        'username': username.trim(),
        'password': password,
        if (email.trim().isNotEmpty) 'email': email.trim(),
        if (displayName != null && displayName.trim().isNotEmpty)
          'display_name': displayName.trim(),
        'birthday': ?birthday,
        'accept_tos': true,
        'tos_version': '2026-12',
      },
      authHook: false,
    );
    return _parse(j);
  }

  /// Exchanges a Supabase (Google provider) access token for a Mercury session.
  Future<Session> google(String supabaseAccessToken) async {
    final j = await _api.post<Map<String, dynamic>>(
      '/v1/auth/google',
      body: {'access_token': supabaseAccessToken},
      authHook: false,
    );
    return _parse(j);
  }

  Future<void> logout() async {
    try {
      await _api.post<dynamic>('/v1/auth/logout', authHook: false);
    } on ApiError {
      // Signing out locally always succeeds.
    }
  }

  Future<bool> usernameAvailable(String u) async {
    final j = await _api.get<Map<String, dynamic>>(
      '/v1/auth/username-available',
      query: {'username': u.trim()},
    );
    return j['available'] == true;
  }

  Future<void> resendVerification() =>
      _api.post<dynamic>('/v1/auth/resend-verification');

  Future<void> verifyEmail(String token) => _api.post<dynamic>(
    '/v1/auth/verify-email',
    body: {'token': token.trim()},
  );

  Future<void> forgotPassword(String email) => _api.post<dynamic>(
    '/v1/auth/forgot-password',
    body: {'email': email.trim()},
    authHook: false,
  );

  Future<User> me() async {
    final j = await _api.get<Map<String, dynamic>>('/v1/me');
    final u = j['user'] is Map ? j['user'] as Map : j;
    return User.fromJson(u.cast<String, dynamic>());
  }

  Future<Map<String, dynamic>> config() =>
      _api.get<Map<String, dynamic>>('/v1/config', authHook: false);
}
