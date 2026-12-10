import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:app_links/app_links.dart';
import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/config.dart';
import '../../../core/api/api_error.dart';
import 'auth_repository.dart';

/// Google sign-in through the system browser (no WebView), using Supabase
/// Auth's PKCE flow. Mobile gets the code back on `mercury://auth-callback`;
/// desktop listens on a loopback port.
class GoogleSignIn {
  GoogleSignIn(this._repo);
  final AuthRepository _repo;

  static bool get _desktop =>
      Platform.isWindows || Platform.isMacOS || Platform.isLinux;

  Future<({String url, String anonKey})?> _supabase() async {
    try {
      final cfg = await _repo.config();
      final auth = cfg['auth'];
      final g = auth is Map ? auth['google'] : null;
      if (g is Map &&
          g['enabled'] != false &&
          g['supabase_url'] is String &&
          g['anon_key'] is String) {
        return (
          url: g['supabase_url'] as String,
          anonKey: g['anon_key'] as String,
        );
      }
    } on ApiError {
      rethrow;
    }
    return null;
  }

  Future<bool> available() async {
    try {
      return await _supabase() != null;
    } on Object {
      return false;
    }
  }

  static String _b64(List<int> b) => base64Url.encode(b).replaceAll('=', '');

  Future<Session> signIn() async {
    final sb = await _supabase();
    if (sb == null) {
      throw ApiError(
        code: 'google_unavailable',
        message: 'Google sign-in isn’t set up on this server yet.',
      );
    }
    final rnd = Random.secure();
    final verifier = _b64(List<int>.generate(48, (_) => rnd.nextInt(256)));
    final challenge = _b64(sha256.convert(utf8.encode(verifier)).bytes);

    HttpServer? server;
    final String redirect;
    if (_desktop) {
      server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      redirect = 'http://127.0.0.1:${server.port}/auth-callback';
    } else {
      redirect = '${AppConfig.scheme}://auth-callback';
    }
    final base = sb.url.replaceAll(RegExp(r'/+$'), '');
    final authorize = Uri.parse('$base/auth/v1/authorize').replace(
      queryParameters: {
        'provider': 'google',
        'redirect_to': redirect,
        'code_challenge': challenge,
        'code_challenge_method': 's256',
      },
    );

    try {
      final codeFuture = _desktop ? _awaitLoopback(server!) : _awaitDeepLink();
      final ok = await launchUrl(
        authorize,
        mode: LaunchMode.externalApplication,
      );
      if (!ok) {
        throw ApiError(code: 'browser', message: 'Couldn’t open the browser.');
      }
      final code = await codeFuture.timeout(
        const Duration(minutes: 5),
        onTimeout: () => throw ApiError(
          code: 'timeout',
          message: 'Google sign-in timed out.',
        ),
      );
      final token = await _exchange(base, sb.anonKey, code, verifier);
      return await _repo.google(token);
    } finally {
      await server?.close(force: true);
    }
  }

  Future<String> _awaitDeepLink() async {
    final links = AppLinks();
    final uri = await links.uriLinkStream.firstWhere(
      (u) => u.scheme == AppConfig.scheme && u.host == 'auth-callback',
    );
    return _codeFrom(uri);
  }

  Future<String> _awaitLoopback(HttpServer server) async {
    await for (final req in server) {
      if (req.uri.path != '/auth-callback') {
        req.response.statusCode = 404;
        await req.response.close();
        continue;
      }
      req.response.headers.contentType = ContentType.html;
      req.response.write(
        '<!doctype html><meta charset="utf-8"><title>Mercury</title>'
        '<body style="background:#0B0A09;color:#F4EDE8;font-family:sans-serif;display:grid;place-items:center;height:100vh">'
        '<p>You’re signed in. You can close this tab and go back to Mercury.</p></body>',
      );
      await req.response.close();
      return _codeFrom(req.uri);
    }
    throw ApiError(code: 'cancelled', message: 'Google sign-in was cancelled.');
  }

  String _codeFrom(Uri uri) {
    final err =
        uri.queryParameters['error_description'] ??
        uri.queryParameters['error'];
    if (err != null) throw ApiError(code: 'google_error', message: err);
    final code = uri.queryParameters['code'];
    if (code == null) {
      throw ApiError(
        code: 'google_error',
        message: 'Google didn’t return a sign-in code.',
      );
    }
    return code;
  }

  Future<String> _exchange(
    String base,
    String anon,
    String code,
    String verifier,
  ) async {
    try {
      final res = await Dio().post<Map<String, dynamic>>(
        '$base/auth/v1/token',
        queryParameters: {'grant_type': 'pkce'},
        data: {'auth_code': code, 'code_verifier': verifier},
        options: Options(
          headers: {'apikey': anon, 'authorization': 'Bearer $anon'},
        ),
      );
      final t = res.data?['access_token'];
      if (t is! String) {
        throw ApiError(
          code: 'google_error',
          message: 'No access token from Google sign-in.',
        );
      }
      return t;
    } on DioException catch (e) {
      throw ApiError.from(e);
    }
  }
}
