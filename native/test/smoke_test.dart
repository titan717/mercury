import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/app/app.dart';
import 'package:mercury/core/providers.dart';
import 'package:mercury/core/storage/secure_store.dart';
import 'package:mercury/features/auth/ui/sign_in_screen.dart';

void main() {
  testWidgets('signed-out app lands on sign in', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          secureStoreProvider.overrideWithValue(MemoryStore()),
          googleAvailableProvider.overrideWith((ref) async => false),
        ],
        child: const MercuryApp(enableDeepLinks: false),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('Welcome back'), findsOneWidget);
  });
}
