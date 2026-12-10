import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme/tokens.dart';
import '../../core/ui/avatar.dart';
import '../ai/state/ai_chats.dart';
import '../chats/state/chat_list.dart';
import '../docks/state/docks_controller.dart';

class SwitchTarget {
  const SwitchTarget({
    required this.title,
    required this.subtitle,
    required this.path,
    required this.icon,
    this.avatar,
  });
  final String title;
  final String subtitle;
  final String path;
  final IconData icon;
  final String? avatar;
}

/// Ranks by prefix match, then word-prefix, then substring.
List<SwitchTarget> rankTargets(
  List<SwitchTarget> all,
  String query, {
  int limit = 30,
}) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return all.take(limit).toList();
  int score(SwitchTarget t) {
    final s = t.title.toLowerCase();
    if (s.startsWith(q)) return 0;
    if (s.split(RegExp(r'[\s_\-#@]+')).any((w) => w.startsWith(q))) return 1;
    if (s.contains(q)) return 2;
    if (t.subtitle.toLowerCase().contains(q)) return 3;
    return -1;
  }

  final scored = [
    for (final t in all)
      if (score(t) case final s when s >= 0) (s, t),
  ]..sort((a, b) => a.$1.compareTo(b.$1));
  return scored.take(limit).map((e) => e.$2).toList();
}

final switchTargetsProvider = Provider<List<SwitchTarget>>((ref) {
  final chats = ref.watch(chatItemsProvider).value ?? const [];
  final docks = ref.watch(docksProvider).value ?? const [];
  final ai = ref.watch(aiChatsProvider).value ?? const [];
  return [
    for (final c in chats)
      if (!c.isAi)
        SwitchTarget(
          title: c.title,
          subtitle: c.isChannel
              ? 'Channel${c.dock == null ? '' : ' in ${c.dock!.name}'}'
              : c.isDm
              ? 'Direct message'
              : 'Group',
          path: '/chat/${c.chat.id}',
          icon: c.isChannel
              ? Icons.tag_rounded
              : Icons.chat_bubble_outline_rounded,
          avatar: c.avatarUrl,
        ),
    for (final d in docks)
      SwitchTarget(
        title: d.name,
        subtitle: 'Dock',
        path: '/dock/${d.id}',
        icon: Icons.groups_2_outlined,
      ),
    for (final a in ai)
      SwitchTarget(
        title: a.title,
        subtitle: 'AI chat',
        path: '/ai/${a.id}',
        icon: Icons.auto_awesome_outlined,
      ),
  ];
});

Future<void> showQuickSwitcher(BuildContext context) => showDialog<void>(
  context: context,
  barrierColor: Colors.black54,
  builder: (_) =>
      const Align(alignment: Alignment(0, -0.5), child: QuickSwitcher()),
);

class QuickSwitcher extends ConsumerStatefulWidget {
  const QuickSwitcher({super.key});
  @override
  ConsumerState<QuickSwitcher> createState() => _QuickSwitcherState();
}

class _QuickSwitcherState extends ConsumerState<QuickSwitcher> {
  String _q = '';
  int _i = 0;

  void _go(SwitchTarget t) {
    Navigator.of(context).pop();
    GoRouter.of(context).go(t.path);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final list = rankTargets(ref.watch(switchTargetsProvider), _q);
    final sel = list.isEmpty ? 0 : _i.clamp(0, list.length - 1);
    return Material(
      color: p.surface1,
      borderRadius: BorderRadius.circular(Radii.lg),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560, maxHeight: 440),
        child: CallbackShortcuts(
          bindings: {
            const SingleActivator(LogicalKeyboardKey.arrowDown): () =>
                setState(() => _i = (sel + 1).clamp(0, list.length - 1)),
            const SingleActivator(LogicalKeyboardKey.arrowUp): () =>
                setState(() => _i = (sel - 1).clamp(0, list.length - 1)),
            const SingleActivator(LogicalKeyboardKey.enter): () {
              if (list.isNotEmpty) _go(list[sel]);
            },
          },
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.all(Space.s3),
                child: TextField(
                  autofocus: true,
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search_rounded),
                    hintText: 'Jump to a chat, dock or AI chat',
                  ),
                  onChanged: (v) => setState(() {
                    _q = v;
                    _i = 0;
                  }),
                ),
              ),
              Flexible(
                child: list.isEmpty
                    ? Padding(
                        padding: const EdgeInsets.all(Space.s6),
                        child: Text(
                          'Nothing matches “$_q”',
                          style: TextStyle(color: p.text3),
                        ),
                      )
                    : ListView.builder(
                        shrinkWrap: true,
                        itemCount: list.length,
                        itemBuilder: (_, i) {
                          final t = list[i];
                          return ListTile(
                            selected: i == sel,
                            selectedTileColor: p.surface3,
                            leading: t.avatar != null
                                ? Avatar(name: t.title, url: t.avatar, size: 32)
                                : Icon(t.icon, color: p.text2),
                            title: Text(
                              t.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            subtitle: Text(t.subtitle),
                            onTap: () => _go(t),
                          );
                        },
                      ),
              ),
              Padding(
                padding: const EdgeInsets.all(Space.s2),
                child: Text(
                  '↑ ↓ to move · Enter to open · Esc to close',
                  style: TextStyle(fontSize: 12, color: p.text3),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
