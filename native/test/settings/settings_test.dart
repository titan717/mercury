import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/update/update_check.dart';
import 'package:mercury/features/settings/state/bug_report.dart';

void main() {
  test('compareVersions orders dotted versions numerically', () {
    expect(compareVersions('1.2.10', '1.2.9'), 1);
    expect(compareVersions('0.6.0', '0.6.0+5'), 0);
    expect(compareVersions('1.0', '1.0.1'), -1);
    expect(compareVersions('2.0.0', '1.99.99'), 1);
  });

  test('update info flags available and required', () {
    const u = UpdateInfo(
      current: '0.6.0',
      latest: '0.7.0',
      minimum: '0.6.5',
      downloadUrl: '',
      notesUrl: '',
    );
    expect(u.available, isTrue);
    expect(u.required, isTrue);
  });

  test('bug report body carries device facts and never message fields', () {
    const ctx = BugContext(
      appVersion: '0.6.0+1',
      platform: 'android',
      osVersion: 'Android 15',
      device: 'Pixel',
    );
    final b = bugReportBody(
      description: '  app froze  ',
      ctx: ctx,
      log: const ['W [api] 500'],
    );
    expect(b['description'], 'app froze');
    expect(b['platform'], 'android');
    expect(b.containsKey('screenshot_id'), isFalse);
    expect(b.keys.toSet(), {
      'description',
      'app_version',
      'platform',
      'os_version',
      'device',
      'log',
    });
  });
}
