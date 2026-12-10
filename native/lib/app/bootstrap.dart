import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart';

import 'desktop.dart';

/// Platform setup that must finish before the first frame.
/// Every step is optional: missing config (Firebase, appcast) switches the feature off.
Future<List<Override>> bootstrap() async {
  // After the first frame the native window exists for sure.
  WidgetsBinding.instance.addPostFrameCallback(
    (_) => unawaited(initDesktopWindow()),
  );
  // Not awaited: update checks must never delay startup.
  unawaited(initAutoUpdater());
  return const [];
}
