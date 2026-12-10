import 'dart:async';
import 'dart:io' show Platform;

import 'package:auto_updater/auto_updater.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:window_manager/window_manager.dart';

import '../core/log/app_log.dart';
import 'config.dart';

bool get isDesktop =>
    !kIsWeb && (Platform.isWindows || Platform.isMacOS || Platform.isLinux);

/// Smallest window that still fits the phone layout.
const minWindowSize = Size(420, 560);
const defaultWindowSize = Size(1200, 780);

/// Resizable window with a minimum size; remembers the last size.
/// Uses window_manager 0.7's nativeapi `Window` (no plugin runner code).
Future<void> initDesktopWindow() async {
  if (!isDesktop) return;
  try {
    final prefs = await SharedPreferences.getInstance();
    final w = prefs.getDouble('win.w');
    final h = prefs.getDouble('win.h');
    final size =
        w != null &&
            h != null &&
            w >= minWindowSize.width &&
            h >= minWindowSize.height
        ? Size(w, h)
        : defaultWindowSize;
    final window = WindowManager.instance.getCurrent();
    if (window == null) return;
    window.title = 'Mercury';
    window.minimumSize = minWindowSize.toNative();
    window.setSize(size.toNative(), false);
    window.center();
    window.show();
    Timer? t;
    WindowManager.instance.addListener((event) {
      if (event is WindowResizedEvent) {
        final s = event.newSize.toSize();
        t?.cancel();
        t = Timer(const Duration(milliseconds: 500), () async {
          await prefs.setDouble('win.w', s.width);
          await prefs.setDouble('win.h', s.height);
        });
      }
    });
  } on Object catch (e) {
    AppLog.warn('desktop', 'window setup failed: $e');
  }
}

/// Sparkle (macOS) / WinSparkle (Windows) via auto_updater. Off unless the
/// build sets MERCURY_APPCAST_URL (release CI does) and it is a release build.
bool get desktopUpdaterEnabled =>
    !kIsWeb &&
    kReleaseMode &&
    (Platform.isMacOS || Platform.isWindows) &&
    AppConfig.appcastUrl.isNotEmpty;

Future<void> initAutoUpdater() async {
  if (!desktopUpdaterEnabled) return;
  try {
    await autoUpdater.setFeedURL(AppConfig.appcastUrl);
    await autoUpdater.setScheduledCheckInterval(6 * 3600);
    unawaited(autoUpdater.checkForUpdates(inBackground: true));
  } on Object catch (e) {
    AppLog.warn('desktop', 'auto-updater unavailable: $e');
  }
}

/// Foreground check from Settings. Returns false when not available.
Future<bool> desktopCheckForUpdates() async {
  if (!desktopUpdaterEnabled) return false;
  try {
    await autoUpdater.checkForUpdates();
    return true;
  } on Object catch (e) {
    AppLog.warn('desktop', 'update check failed: $e');
    return false;
  }
}
