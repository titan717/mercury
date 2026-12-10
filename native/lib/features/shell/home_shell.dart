import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/ui/states.dart';
import '../auth/state/auth_controller.dart';

/// Placeholder until the chat shell lands in M4.
class HomeShell extends ConsumerWidget {
  const HomeShell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Mercury'),
        actions: [
          IconButton(
            tooltip: 'Sign out',
            icon: const Icon(Icons.logout_rounded),
            onPressed: () =>
                ref.read(authControllerProvider.notifier).signOut(),
          ),
        ],
      ),
      body: EmptyState(
        icon: Icons.forum_outlined,
        title: 'Signed in as @${user?.username ?? ''}',
        body: 'Chats arrive in the next build.',
      ),
    );
  }
}
