import 'package:material_ui/material_ui.dart';

import '../../../core/ui/states.dart';

/// AI chat home. Filled in by M6.
class AiPage extends StatelessWidget {
  const AiPage({super.key, this.chatId, this.onBack});
  final String? chatId;
  final VoidCallback? onBack;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('AI')),
    body: const EmptyState(
      icon: Icons.auto_awesome_outlined,
      title: 'AI chat',
      body: 'Coming in the next build.',
    ),
  );
}
