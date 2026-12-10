import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../api/api_client.dart';

/// Compares dotted versions ("1.2.10" > "1.2.9"); ignores build suffixes.
int compareVersions(String a, String b) {
  List<int> parts(String v) => v
      .split(RegExp(r'[+-]'))
      .first
      .split('.')
      .map((x) => int.tryParse(x) ?? 0)
      .toList();
  final x = parts(a), y = parts(b);
  for (var i = 0; i < 3; i++) {
    final d = (i < x.length ? x[i] : 0) - (i < y.length ? y[i] : 0);
    if (d != 0) return d.sign;
  }
  return 0;
}

String get platformName {
  if (kIsWeb) return 'web';
  if (Platform.isAndroid) return 'android';
  if (Platform.isIOS) return 'ios';
  if (Platform.isWindows) return 'windows';
  if (Platform.isMacOS) return 'macos';
  return 'linux';
}

class UpdateInfo {
  const UpdateInfo({
    required this.current,
    required this.latest,
    required this.minimum,
    required this.downloadUrl,
    required this.notesUrl,
  });
  final String current;
  final String latest;
  final String minimum;
  final String downloadUrl;
  final String notesUrl;

  bool get available => compareVersions(latest, current) > 0;
  bool get required => compareVersions(minimum, current) > 0;
}

/// `GET /v1/app/version?platform=` against the installed version.
Future<UpdateInfo> checkForUpdate(ApiClient api) async {
  final info = await PackageInfo.fromPlatform();
  final r = await api.get<Map<String, dynamic>>(
    '/v1/app/version',
    query: {'platform': platformName},
  );
  return UpdateInfo(
    current: info.version,
    latest: (r['latest_version'] as String?) ?? info.version,
    minimum: (r['minimum_version'] as String?) ?? '0.0.0',
    downloadUrl: (r['download_url'] as String?) ?? '',
    notesUrl: (r['release_notes_url'] as String?) ?? '',
  );
}
