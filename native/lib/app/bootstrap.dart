import 'package:flutter_riverpod/misc.dart';

/// Platform setup that must finish before the first frame.
/// Every step is optional: missing config (Firebase, appcast) switches the feature off.
Future<List<Override>> bootstrap() async {
  return const [];
}
