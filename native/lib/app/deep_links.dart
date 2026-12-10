import 'dart:async';

import 'package:app_links/app_links.dart';

import '../core/log/app_log.dart';
import 'config.dart';

/// Maps `mercury://…` and `https://<web>/…` links to in-app locations.
/// Returns null for links the app doesn't handle (e.g. auth callbacks,
/// which [GoogleSignIn] consumes itself).
String? locationForLink(Uri uri) {
  final isScheme = uri.scheme == AppConfig.scheme;
  final segments = isScheme
      ? [uri.host, ...uri.pathSegments]
      : uri.pathSegments;
  final parts = segments.where((s) => s.isNotEmpty).toList();
  if (parts.isEmpty) return '/home';
  switch (parts.first) {
    case 'verify':
      final t = uri.queryParameters['token'];
      return t == null
          ? '/verify'
          : '/verify?token=${Uri.encodeQueryComponent(t)}';
    case 'chat' || 'chats' || 'c':
      return parts.length > 1 ? '/chat/${parts[1]}' : '/home';
    case 'dock' || 'docks':
      return parts.length > 1 ? '/dock/${parts[1]}' : '/home';
    case 'u' || 'profile':
      return parts.length > 1 ? '/profile/${parts[1]}' : null;
    case 'auth-callback':
      return null;
    default:
      return null;
  }
}

class DeepLinks {
  DeepLinks(this._go);
  final void Function(String location) _go;
  StreamSubscription<Uri>? _sub;

  Future<void> start() async {
    final links = AppLinks();
    try {
      final initial = await links.getInitialLink();
      if (initial != null) _handle(initial);
    } on Object catch (e) {
      AppLog.warn('links', 'initial link failed: $e');
    }
    _sub = links.uriLinkStream.listen(
      _handle,
      onError: (Object e) => AppLog.warn('links', '$e'),
    );
  }

  void _handle(Uri uri) {
    final loc = locationForLink(uri);
    if (loc != null) _go(loc);
  }

  void dispose() => _sub?.cancel();
}
