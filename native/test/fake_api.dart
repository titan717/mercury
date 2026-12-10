import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:mercury/core/api/api_client.dart';

typedef Handler = Object? Function(RequestOptions o);

class FakeReply {
  FakeReply(this.status, this.body, {this.headers = const {}});
  final int status;
  final Object? body;
  final Map<String, List<String>> headers;
}

/// Routes `METHOD /path` to handlers. A handler may return a [FakeReply],
/// throw a [DioException] (to simulate network loss) or return JSON.
class FakeAdapter implements HttpClientAdapter {
  final routes = <String, Handler>{};
  final calls = <RequestOptions>[];

  void on(String method, String path, Handler h) => routes['$method $path'] = h;

  @override
  Future<ResponseBody> fetch(
    RequestOptions o,
    Stream<Uint8List>? body,
    Future<void>? cancel,
  ) async {
    calls.add(o);
    final h = routes['${o.method} ${o.path}'];
    if (h == null) {
      return ResponseBody.fromString(
        '{"error":"not_found"}',
        404,
        headers: _json,
      );
    }
    final r = h(o);
    final reply = r is FakeReply ? r : FakeReply(200, r);
    return ResponseBody.fromString(
      jsonEncode(reply.body),
      reply.status,
      headers: {..._json, ...reply.headers},
    );
  }

  static const _json = {
    Headers.contentTypeHeader: ['application/json'],
  };

  @override
  void close({bool force = false}) {}
}

ApiClient fakeClient(FakeAdapter a) {
  final dio = Dio(BaseOptions(baseUrl: 'http://test'))..httpClientAdapter = a;
  return ApiClient(token: () => 't', dio: dio);
}

DioException offline(RequestOptions o) => DioException(
  requestOptions: o,
  type: DioExceptionType.connectionError,
  message: 'offline',
);
