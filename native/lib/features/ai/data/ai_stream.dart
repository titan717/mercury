import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_error.dart';
import 'ai_models.dart';
import 'effort.dart';

/// One event from `POST /ai/v1/chat` (SSE `data: {...}` lines).
class AiEvent {
  AiEvent(this.type, this.data);
  final String type;
  final Map<String, dynamic> data;
  String get delta => (data['delta'] as String?) ?? '';
}

/// Splits an SSE byte stream into JSON events; ignores `: beat` comments.
Stream<AiEvent> parseSse(Stream<List<int>> bytes) async* {
  final buf = StringBuffer();
  await for (final chunk in bytes.cast<List<int>>().transform(utf8.decoder)) {
    buf.write(chunk);
    var s = buf.toString();
    int i;
    while ((i = s.indexOf('\n\n')) >= 0) {
      final block = s.substring(0, i);
      s = s.substring(i + 2);
      final data = block
          .split('\n')
          .where((l) => l.startsWith('data:'))
          .map((l) => l.substring(5).trimLeft())
          .join('\n');
      if (data.isEmpty) continue;
      try {
        final j = (jsonDecode(data) as Map).cast<String, dynamic>();
        yield AiEvent((j['type'] as String?) ?? '', j);
      } on FormatException {
        // Skip malformed frames.
      }
    }
    buf
      ..clear()
      ..write(s);
  }
}

class AiTurn {
  const AiTurn(this.role, this.content);
  final String role; // user | assistant
  final String content;
  Map<String, dynamic> toJson() => {'role': role, 'content': content};
}

/// Streams one assistant reply. Throws [ApiError] for HTTP failures,
/// including 429 with `retryAfter`.
class AiClient {
  AiClient(this.api);
  final ApiClient api;

  Stream<AiEvent> chat({
    required AiProvider provider,
    required String model,
    required Effort effort,
    required List<AiTurn> messages,
    String? key,
    CancelToken? cancel,
    bool web = true,
  }) async* {
    final Response<ResponseBody> res;
    try {
      res = await api.dio.post<ResponseBody>(
        '/ai/v1/chat',
        data: {
          'provider': provider.name,
          'model': model,
          'effort': {'level': effort.name, 'maxSteps': effort.steps},
          'messages': messages.map((m) => m.toJson()).toList(),
          // Agent toolkit: native chats get the server's web tools (search, read a page,
          // deep research). None of them change anything, so no approval round-trips.
          'agent_mode': web,
          'tools_enabled': {'github': false, 'secrets': false, 'web': web},
          'auto_approve': false,
        },
        cancelToken: cancel,
        options: Options(
          responseType: ResponseType.stream,
          headers: {
            'accept': 'text/event-stream',
            if (key != null && key.isNotEmpty) 'x-provider-key': key,
          },
          validateStatus: (_) => true,
          receiveTimeout: const Duration(minutes: 5),
        ),
      );
    } on DioException catch (e) {
      throw ApiError.from(e);
    }
    final status = res.statusCode ?? 0;
    final body = res.data;
    if (status >= 400 || body == null) {
      var text = '';
      if (body != null) {
        text = await body.stream
            .cast<List<int>>()
            .transform(utf8.decoder)
            .join();
      }
      String code = 'http_$status';
      String? message;
      try {
        final j = jsonDecode(text);
        if (j is Map) {
          code = (j['error'] as String?) ?? code;
          message = j['message'] as String?;
        }
      } on FormatException {
        // Not JSON.
      }
      final retry = int.tryParse(res.headers.value('retry-after') ?? '');
      throw ApiError(
        code: code,
        status: status,
        retryAfter: retry == null ? null : Duration(seconds: retry),
        message:
            message ??
            (status == 429
                ? (retry == null
                      ? 'Too many requests. Try again shortly.'
                      : 'Too many requests. Try again in ${retry}s.')
                : 'The AI service returned $status.'),
      );
    }
    yield* parseSse(body.stream);
  }

  Future<void> stop(String runId) async {
    try {
      await api.post<dynamic>('/ai/v1/chat/$runId/stop');
    } on Object {
      // The cancel token closes the stream anyway.
    }
  }

  /// "Test connection" for a preset. OpenRouter keys are checked against
  /// OpenRouter's key endpoint (models are public, so listing them proves
  /// nothing); Gemini keys list models through the Mercury AI service.
  /// Returns a short human result.
  Future<String> test(AiProvider provider, String key, {Dio? public}) async {
    if (provider == AiProvider.openrouter) {
      final d = public ?? Dio();
      try {
        final r = await d.get<Map<String, dynamic>>(
          'https://openrouter.ai/api/v1/key',
          options: Options(headers: {'authorization': 'Bearer $key'}),
        );
        final data =
            (r.data?['data'] as Map?)?.cast<String, dynamic>() ?? const {};
        final label = data['label'] as String?;
        final free = data['is_free_tier'] == true;
        return 'Connected${label == null ? '' : ' as $label'}${free ? ' (free tier)' : ''}.';
      } on DioException catch (e) {
        final s = e.response?.statusCode;
        throw ApiError(
          code: s == 401 ? 'invalid_key' : 'provider_error',
          status: s,
          message: s == 401
              ? 'OpenRouter rejected this key.'
              : 'Couldn’t reach OpenRouter.',
        );
      }
    }
    try {
      final r = await api.dio.get<Map<String, dynamic>>(
        '/ai/v1/models',
        queryParameters: {'provider': provider.name},
        options: Options(headers: {'x-provider-key': key}),
      );
      final n = (r.data?['models'] as List? ?? const []).length;
      return 'Connected. $n models available.';
    } on DioException catch (e) {
      throw ApiError.from(e);
    }
  }
}
