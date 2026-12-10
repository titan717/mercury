import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/features/notifications/notification_service.dart';

void main() {
  test('notify modes', () {
    expect(shouldNotify('all', mentioned: false), isTrue);
    expect(shouldNotify('mentions', mentioned: false), isFalse);
    expect(shouldNotify('mentions', mentioned: true), isTrue);
    expect(shouldNotify('mute', mentioned: true), isFalse);
    expect(shouldNotify('unknown', mentioned: false), isTrue);
  });
}
