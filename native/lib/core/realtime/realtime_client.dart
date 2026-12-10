import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:web_socket_channel/web_socket_channel.dart';

import '../../app/config.dart';
import '../api/api_client.dart';
import '../log/app_log.dart';

enum RtStatus { offline, connecting, online }

/// One realtime connection to api.secrets, in either of the server's modes:
/// - `ws`: the API's own WebSocket (`/v1/ws`).
/// - `supabase`: a Supabase Realtime broadcast channel for receiving, REST for sending.
///
/// Reconnects with jittered exponential backoff. Emits decoded server frames.
class RealtimeClient {
  RealtimeClient({
    required this.api,
    required this.token,
    WebSocketChannel Function(Uri)? connect,
  }) : _connect = connect ?? WebSocketChannel.connect;

  final ApiClient api;
  final String? Function() token;
  final WebSocketChannel Function(Uri) _connect;

  final _frames = StreamController<Map<String, dynamic>>.broadcast();
  final _status = StreamController<RtStatus>.broadcast();
  RtStatus _current = RtStatus.offline;

  WebSocketChannel? _ch;
  StreamSubscription<dynamic>? _sub;
  Timer? _heartbeat;
  Timer? _hello;
  Timer? _retry;
  int _attempt = 0;
  int _ref = 0;
  bool _running = false;
  String _mode = 'ws';

  Stream<Map<String, dynamic>> get frames => _frames.stream;
  Stream<RtStatus> get status => _status.stream;
  RtStatus get current => _current;
  String get mode => _mode;

  void _set(RtStatus s) {
    if (_current == s) return;
    _current = s;
    _status.add(s);
  }

  Future<void> start() async {
    if (_running) return;
    _running = true;
    await _open();
  }

  Future<void> stop({bool bye = true}) async {
    _running = false;
    _retry?.cancel();
    await _teardown();
    if (bye && _mode == 'supabase') {
      unawaited(
        api.post<dynamic>('/v1/rt/bye').then((_) {}, onError: (Object _) {}),
      );
    }
    _set(RtStatus.offline);
  }

  /// Force a reconnect now (app resumed, network came back).
  Future<void> kick() async {
    if (!_running) return;
    if (_current == RtStatus.online) return;
    _retry?.cancel();
    _attempt = 0;
    await _open();
  }

  Future<void> _teardown() async {
    _heartbeat?.cancel();
    _hello?.cancel();
    await _sub?.cancel();
    _sub = null;
    try {
      await _ch?.sink.close();
    } on Object {
      // already closed
    }
    _ch = null;
  }

  Future<void> _open() async {
    await _teardown();
    if (!_running) return;
    final t = token();
    if (t == null) return;
    _set(RtStatus.connecting);
    try {
      final info = await api.post<Map<String, dynamic>>('/v1/rt/session');
      _mode = (info['mode'] as String?) ?? 'ws';
      if (_mode == 'supabase') {
        await _openSupabase(info);
      } else {
        await _openWs(t);
      }
    } on Object catch (e) {
      AppLog.warn('rt', 'connect failed: $e');
      _scheduleRetry();
    }
  }

  Future<void> _openWs(String t) async {
    final uri = Uri.parse('${AppConfig.wsBase}/v1/ws')
        .replace(queryParameters: {'token': t});
    final ch = _connect(uri);
    _ch = ch;
    await ch.ready;
    _sub = ch.stream.listen(
      (raw) {
        final f = _decode(raw);
        if (f == null) return;
        if (f['t'] == 'ping') {
          ch.sink.add(jsonEncode({'t': 'pong'}));
          return;
        }
        if (f['t'] == 'ready') _online();
        _frames.add(f);
      },
      onDone: _lost,
      onError: (Object _) => _lost(),
      cancelOnError: true,
    );
  }

  Future<void> _openSupabase(Map<String, dynamic> info) async {
    final base = (info['url'] as String)
        .replaceAll(RegExp(r'/+$'), '')
        .replaceFirst(RegExp('^http'), 'ws');
    final key = info['key'] as String;
    final topic = info['topic'] as String;
    final myDevice = info['device_id'] as String?;
    final helloEvery = (info['hello_every_s'] as num?)?.toInt() ?? 30;
    final uri = Uri.parse('$base/realtime/v1/websocket')
        .replace(queryParameters: {'apikey': key, 'vsn': '1.0.0'});
    final ch = _connect(uri);
    _ch = ch;
    await ch.ready;
    final joinRef = '${++_ref}';
    void push(
      String topic,
      String event,
      Map<String, dynamic> payload, [
      String? jr,
    ]) {
      ch.sink.add(
        jsonEncode({
          'topic': topic,
          'event': event,
          'payload': payload,
          'ref': '${++_ref}',
          'join_ref': ?jr,
        }),
      );
    }

    _sub = ch.stream.listen(
      (raw) {
        final m = _decode(raw);
        if (m == null) return;
        final event = m['event'];
        if (event == 'phx_reply' && m['ref'] == joinRef) {
          final ok = (m['payload'] as Map?)?['status'] == 'ok';
          if (ok) {
            _online();
            unawaited(_sayHello());
          } else {
            _lost();
          }
          return;
        }
        if (event == 'phx_error' || event == 'phx_close') {
          if (m['topic'] != 'phoenix') _lost();
          return;
        }
        if (event == 'broadcast') {
          final p = (m['payload'] as Map?)?['payload'];
          if (p is Map && p['f'] is Map) {
            if (p['x'] != null && p['x'] == myDevice) return;
            _frames.add((p['f'] as Map).cast<String, dynamic>());
          }
        }
      },
      onDone: _lost,
      onError: (Object _) => _lost(),
      cancelOnError: true,
    );
    ch.sink.add(
      jsonEncode({
        'topic': 'realtime:$topic',
        'event': 'phx_join',
        'payload': {
          'config': {
            'broadcast': {'self': false, 'ack': false},
            'presence': {'key': ''},
            'private': false,
          },
        },
        'ref': joinRef,
        'join_ref': joinRef,
      }),
    );
    _heartbeat = Timer.periodic(
      const Duration(seconds: 25),
      (_) => push('phoenix', 'heartbeat', {}),
    );
    _hello = Timer.periodic(
      Duration(seconds: helloEvery),
      (_) => unawaited(_sayHello()),
    );
  }

  Future<void> _sayHello() async {
    try {
      final r = await api.post<Map<String, dynamic>>('/v1/rt/hello');
      for (final f in (r['frames'] as List? ?? const [])) {
        if (f is Map) _frames.add(f.cast<String, dynamic>());
      }
    } on Object {
      // presence only
    }
  }

  /// Sends a client frame and returns any frames the server answers with.
  /// WS mode answers arrive on [frames]; supabase mode answers come back here
  /// and are also re-emitted on [frames].
  Future<List<Map<String, dynamic>>> request(Map<String, dynamic> frame) async {
    if (_mode == 'ws') {
      final ch = _ch;
      if (ch != null && _current == RtStatus.online) {
        ch.sink.add(jsonEncode(frame));
        return const [];
      }
    }
    final r = await api.post<Map<String, dynamic>>('/v1/rt/frame', body: frame);
    final out = <Map<String, dynamic>>[];
    for (final f in (r['frames'] as List? ?? const [])) {
      if (f is Map) {
        final m = f.cast<String, dynamic>();
        out.add(m);
        _frames.add(m);
      }
    }
    return out;
  }

  void _online() {
    _attempt = 0;
    _set(RtStatus.online);
    _frames.add({'t': '_connected'});
  }

  void _lost() {
    if (!_running) return;
    _set(RtStatus.offline);
    unawaited(_teardown());
    _scheduleRetry();
  }

  void _scheduleRetry() {
    if (!_running) return;
    _set(RtStatus.offline);
    _retry?.cancel();
    final ms = backoffMs(_attempt++);
    _retry = Timer(Duration(milliseconds: ms), () => unawaited(_open()));
  }

  /// 0.5s, 1s, 2s … capped at 30s, ±25% jitter.
  static int backoffMs(int attempt, [Random? rnd]) {
    final base = min(30000, 500 * pow(2, min(attempt, 10)).toInt());
    final j = (rnd ?? Random()).nextDouble() * 0.5 - 0.25;
    return (base * (1 + j)).round();
  }

  Map<String, dynamic>? _decode(dynamic raw) {
    try {
      final v = jsonDecode(raw is String ? raw : utf8.decode(raw as List<int>));
      return v is Map ? v.cast<String, dynamic>() : null;
    } on Object {
      return null;
    }
  }

  Future<void> dispose() async {
    await stop(bye: false);
    await _frames.close();
    await _status.close();
  }
}
