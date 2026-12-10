import 'package:dio/dio.dart';

/// A server or network failure, normalised for the UI.
class ApiError implements Exception {
  ApiError({
    required this.code,
    required this.message,
    this.status,
    this.retryAfter,
  });

  factory ApiError.from(Object error) {
    if (error is ApiError) return error;
    if (error is DioException) {
      final res = error.response;
      if (res == null) {
        return ApiError(
          code: 'network',
          message: 'Can’t reach Mercury. Check your connection and try again.',
        );
      }
      final data = res.data;
      final retry = int.tryParse(res.headers.value('retry-after') ?? '');
      String code = 'http_${res.statusCode}';
      String? message;
      if (data is Map) {
        if (data['error'] is String) code = data['error'] as String;
        if (data['message'] is String) message = data['message'] as String;
      }
      return ApiError(
        code: code,
        status: res.statusCode,
        retryAfter: retry == null ? null : Duration(seconds: retry),
        message: message ?? _fallback(res.statusCode, retry),
      );
    }
    return ApiError(code: 'unknown', message: 'Something went wrong.');
  }

  static String _fallback(int? status, int? retry) => switch (status) {
    401 => 'Your session ended. Sign in again.',
    403 => 'You don’t have access to that.',
    404 => 'Not found.',
    423 => 'Too many attempts. Try again later.',
    429 =>
      retry == null
          ? 'Slow down a little and try again.'
          : 'Slow down a little. Try again in ${retry}s.',
    _ => 'Something went wrong. Try again.',
  };

  final String code;
  final String message;
  final int? status;
  final Duration? retryAfter;

  bool get isUnauthorized => status == 401;
  bool get isNetwork => code == 'network';
  bool get isRateLimited => status == 429;

  @override
  String toString() => 'ApiError($code, $status): $message';
}
