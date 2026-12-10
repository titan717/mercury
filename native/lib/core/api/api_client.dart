import 'dart:async';

import 'package:dio/dio.dart';

import '../../app/config.dart';
import '../log/app_log.dart';
import 'api_error.dart';

typedef TokenGetter = String? Function();

/// HTTP client for api.secrets. Adds the bearer token, maps errors to
/// [ApiError], retries idempotent GETs once on network failure, and reports
/// 401s so the session can be dropped.
class ApiClient {
  ApiClient({
    required this._token,
    String? baseUrl,
    Dio? dio,
    this.userAgent = 'Mercury-Native',
  }) : dio =
           dio ??
           Dio(
             BaseOptions(
               baseUrl: baseUrl ?? AppConfig.apiBase,
               connectTimeout: const Duration(seconds: 15),
               receiveTimeout: const Duration(seconds: 30),
               sendTimeout: const Duration(seconds: 60),
               headers: {'accept': 'application/json'},
             ),
           ) {
    this.dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final t = _token();
          if (t != null && t.isNotEmpty) {
            options.headers['authorization'] = 'Bearer $t';
          }
          options.headers['x-client'] = userAgent;
          handler.next(options);
        },
        onError: (e, handler) async {
          final opts = e.requestOptions;
          final isNetwork =
              e.type == DioExceptionType.connectionError ||
              e.type == DioExceptionType.connectionTimeout;
          if (isNetwork &&
              opts.method == 'GET' &&
              opts.extra['retried'] != true) {
            opts.extra['retried'] = true;
            await Future<void>.delayed(const Duration(milliseconds: 600));
            try {
              return handler.resolve(await this.dio.fetch<dynamic>(opts));
            } on DioException catch (e2) {
              return handler.next(e2);
            }
          }
          if (e.response?.statusCode == 401 &&
              opts.extra['noAuthHook'] != true) {
            _unauthorized.add(null);
          }
          handler.next(e);
        },
      ),
    );
  }

  final Dio dio;
  final TokenGetter _token;
  final String userAgent;
  final _unauthorized = StreamController<void>.broadcast();

  /// Fires when any authenticated call returns 401.
  Stream<void> get onUnauthorized => _unauthorized.stream;

  Future<T> get<T>(
    String path, {
    Map<String, dynamic>? query,
    bool authHook = true,
  }) => _run(
    () => dio.get<dynamic>(path, queryParameters: query, options: _o(authHook)),
  );

  Future<T> post<T>(String path, {Object? body, bool authHook = true}) => _run(
    () => dio.post<dynamic>(
      path,
      data: body ?? const <String, dynamic>{},
      options: _o(authHook),
    ),
  );

  Future<T> put<T>(String path, {Object? body}) => _run(
    () => dio.put<dynamic>(path, data: body ?? const <String, dynamic>{}),
  );

  Future<T> patch<T>(String path, {Object? body}) => _run(
    () => dio.patch<dynamic>(path, data: body ?? const <String, dynamic>{}),
  );

  Future<T> delete<T>(String path, {Object? body}) =>
      _run(() => dio.delete<dynamic>(path, data: body));

  Options _o(bool authHook) => Options(extra: {'noAuthHook': !authHook});

  Future<T> _run<T>(Future<Response<dynamic>> Function() call) async {
    try {
      final res = await call();
      return res.data as T;
    } on Object catch (e, st) {
      final err = ApiError.from(e);
      AppLog.warn('api', '${err.code} ${err.status ?? ''}');
      if (err.code == 'unknown') AppLog.error('api', e, st);
      throw err;
    }
  }

  void dispose() => _unauthorized.close();
}
