import 'dart:collection';

import 'package:flutter/foundation.dart';

/// In-memory ring buffer of recent errors for bug reports.
/// Never put message content, tokens or keys in here.
abstract final class AppLog {
  static final _entries = ListQueue<String>();
  static const _max = 200;

  static void info(String scope, String msg) => _add('I', scope, msg);
  static void warn(String scope, String msg) => _add('W', scope, msg);
  static void error(String scope, Object err, [StackTrace? st]) {
    final first = st?.toString().split('\n').take(4).join(' | ');
    _add('E', scope, '$err${first == null ? '' : ' @ $first'}');
  }

  static void _add(String level, String scope, String msg) {
    final line =
        '${DateTime.now().toUtc().toIso8601String()} $level [$scope] ${_scrub(msg)}';
    _entries.addLast(line);
    while (_entries.length > _max) {
      _entries.removeFirst();
    }
    if (kDebugMode) debugPrint(line);
  }

  static String _scrub(String s) => s
      .replaceAll(RegExp(r'Bearer [A-Za-z0-9._-]+'), 'Bearer ***')
      .replaceAll(RegExp(r'eyJ[A-Za-z0-9._-]{20,}'), '***');

  static List<String> recent([int n = 80]) =>
      _entries.toList().reversed.take(n).toList().reversed.toList();
}
