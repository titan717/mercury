import 'dart:io' show Platform;

import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../../../core/api/api_client.dart';
import '../../../core/log/app_log.dart';
import '../../../core/update/update_check.dart';

/// Device facts attached to a bug report. No message content, no keys.
class BugContext {
  const BugContext({
    required this.appVersion,
    required this.platform,
    required this.osVersion,
    required this.device,
  });
  final String appVersion;
  final String platform;
  final String osVersion;
  final String device;
}

Future<BugContext> collectBugContext() async {
  final pkg = await PackageInfo.fromPlatform();
  var os = kIsWeb ? 'web' : Platform.operatingSystemVersion;
  var device = 'unknown';
  try {
    final d = DeviceInfoPlugin();
    if (!kIsWeb && Platform.isAndroid) {
      final a = await d.androidInfo;
      os = 'Android ${a.version.release} (SDK ${a.version.sdkInt})';
      device = '${a.manufacturer} ${a.model}';
    } else if (!kIsWeb && Platform.isIOS) {
      final i = await d.iosInfo;
      os = '${i.systemName} ${i.systemVersion}';
      device = i.utsname.machine;
    } else if (!kIsWeb && Platform.isMacOS) {
      final m = await d.macOsInfo;
      os = 'macOS ${m.osRelease}';
      device = m.model;
    } else if (!kIsWeb && Platform.isWindows) {
      final w = await d.windowsInfo;
      os = 'Windows ${w.displayVersion} (build ${w.buildNumber})';
      device = 'PC';
    }
  } on Object catch (e) {
    AppLog.warn('bug', 'device info failed: $e');
  }
  String clip(String s, int n) => s.length <= n ? s : s.substring(0, n);
  return BugContext(
    appVersion: clip('${pkg.version}+${pkg.buildNumber}', 40),
    platform: platformName,
    osVersion: clip(os, 120),
    device: clip(device, 120),
  );
}

/// Body for `POST /v1/bug-reports`. The log is the app's own diagnostic
/// ring buffer, which never records message text (see AppLog).
Map<String, dynamic> bugReportBody({
  required String description,
  required BugContext ctx,
  required List<String> log,
  String? screenshotId,
}) => {
  'description': description.trim(),
  'app_version': ctx.appVersion,
  'platform': ctx.platform,
  'os_version': ctx.osVersion,
  'device': ctx.device,
  'log': log,
  'screenshot_id': ?screenshotId,
};

Future<String> sendBugReport(
  ApiClient api, {
  required String description,
  required bool includeLog,
  String? screenshotId,
}) async {
  final ctx = await collectBugContext();
  final r = await api.post<Map<String, dynamic>>(
    '/v1/bug-reports',
    body: bugReportBody(
      description: description,
      ctx: ctx,
      log: includeLog ? AppLog.recent(120) : const [],
      screenshotId: screenshotId,
    ),
  );
  return (r['id'] as String?) ?? '';
}
