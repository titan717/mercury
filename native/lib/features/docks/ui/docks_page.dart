import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/providers.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/states.dart';
import '../../chats/state/chat_list.dart';
import '../../safety/report_dialog.dart';
import '../data/dock.dart';
import '../state/docks_controller.dart';

/// Docks are capped at this many members on the free plan.
const dockMemberCap = 1000;

class DocksPage extends ConsumerWidget {
  const DocksPage({super.key, this.selectedId, required this.onOpenDock});
  final String? selectedId;
  final void Function(String dockId) onOpenDock;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final docks = ref.watch(docksProvider);
    return Scaffold(
      backgroundColor: p.bg,
      appBar: AppBar(
        title: const Text('Docks'),
        actions: [
          IconButton(
            tooltip: 'Join with invite code',
            icon: const Icon(Icons.vpn_key_outlined),
            onPressed: () => _joinByCode(context, ref),
          ),
          IconButton(
            tooltip: 'Discover docks',
            icon: const Icon(Icons.explore_outlined),
            onPressed: () => _discover(context, ref),
          ),
        ],
      ),
      body: docks.when(
        loading: () => const SkeletonList(count: 6),
        error: (e, _) => ErrorRetry(
          error: e,
          onRetry: () => ref.read(docksProvider.notifier).refresh(),
        ),
        data: (list) => list.isEmpty
            ? EmptyState(
                icon: Icons.groups_2_outlined,
                title: 'No docks yet',
                body: 'Docks are communities with channels. Find one to join, or use an invite code.',
                action: FilledButton.icon(
                  icon: const Icon(Icons.explore_outlined),
                  label: const Text('Discover docks'),
                  onPressed: () => _discover(context, ref),
                ),
              )
            : RefreshIndicator(
                onRefresh: () => ref.read(docksProvider.notifier).refresh(),
                child: ListView.builder(
                  itemCount: list.length,
                  itemBuilder: (_, i) => DockTile(
                    dock: list[i],
                    selected: list[i].id == selectedId,
                    onTap: () => onOpenDock(list[i].id),
                  ),
                ),
              ),
      ),
    );
  }

  Future<void> _discover(BuildContext context, WidgetRef ref) =>
      showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (_) => FractionallySizedBox(
          heightFactor: 0.85,
          child: _DiscoverSheet(onOpenDock: onOpenDock),
        ),
      );

  Future<void> _joinByCode(BuildContext context, WidgetRef ref) async {
    final c = TextEditingController();
    final code = await showDialog<String>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Join with invite code'),
        content: TextField(
          controller: c,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Invite code'),
          onSubmitted: (v) => Navigator.of(d).pop(v),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(d).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(d).pop(c.text),
            child: const Text('Join'),
          ),
        ],
      ),
    );
    c.dispose();
    if (code == null || code.trim().isEmpty) return;
    try {
      final d = await ref.read(docksProvider.notifier).joinByCode(code);
      onOpenDock(d.id);
    } on Object catch (e) {
      if (context.mounted) showError(context, e);
    }
  }
}

class DockTile extends StatelessWidget {
  const DockTile({
    super.key,
    required this.dock,
    required this.onTap,
    this.selected = false,
    this.trailing,
  });
  final Dock dock;
  final VoidCallback onTap;
  final bool selected;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return ListTile(
      selected: selected,
      selectedTileColor: p.surface2,
      leading: Avatar(name: dock.name, url: dock.iconUrl, square: true),
      title: Text(dock.name, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(
        '${dock.visibility == 'private' ? 'Private' : 'Public'} · ${dock.memberCount} ${dock.memberCount == 1 ? 'member' : 'members'}',
        style: TextStyle(color: p.text3),
      ),
      trailing: trailing,
      onTap: onTap,
    );
  }
}

class _DiscoverSheet extends ConsumerStatefulWidget {
  const _DiscoverSheet({required this.onOpenDock});
  final void Function(String) onOpenDock;
  @override
  ConsumerState<_DiscoverSheet> createState() => _DiscoverSheetState();
}

class _DiscoverSheetState extends ConsumerState<_DiscoverSheet> {
  Timer? _t;
  List<Dock>? _results;
  Object? _error;
  String _q = '';
  final _joining = <String>{};

  @override
  void initState() {
    super.initState();
    _search('');
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> _search(String q) async {
    _q = q;
    setState(() => _error = null);
    try {
      final r = await ref
          .read(apiClientProvider)
          .get<List<dynamic>>('/v1/docks/discover', query: {'q': q});
      if (!mounted || q != _q) return;
      setState(
        () => _results = r
            .whereType<Map<String, dynamic>>()
            .map(Dock.fromJson)
            .toList(),
      );
    } on Object catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _join(Dock d) async {
    if (d.memberCount >= dockMemberCap) {
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('This dock is full'),
          content: const Text(
            'Docks can have up to $dockMemberCap members for now. Paid plans with bigger docks are coming.',
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(c).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      return;
    }
    setState(() => _joining.add(d.id));
    try {
      await ref.read(docksProvider.notifier).join(d.id);
      if (!mounted) return;
      Navigator.of(context).pop();
      widget.onOpenDock(d.id);
    } on Object catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _joining.remove(d.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final mine = {
      for (final d in ref.watch(docksProvider).value ?? const <Dock>[]) d.id,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(Space.s4, 0, Space.s4, Space.s3),
          child: Text(
            'Discover docks',
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.s4),
          child: TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search_rounded),
              hintText: 'Search public docks',
            ),
            onChanged: (v) {
              _t?.cancel();
              _t = Timer(
                const Duration(milliseconds: 250),
                () => _search(v.trim()),
              );
            },
          ),
        ),
        const SizedBox(height: Space.s2),
        Expanded(
          child: _error != null
              ? ErrorRetry(error: _error!, onRetry: () => _search(_q))
              : _results == null
              ? const SkeletonList(count: 6)
              : _results!.isEmpty
              ? const EmptyState(
                  icon: Icons.search_off_rounded,
                  title: 'No docks found',
                  body: 'Try a different name or handle.',
                )
              : ListView(
                  children: [
                    for (final d in _results!)
                      DockTile(
                        dock: d,
                        onTap: () {
                          if (mine.contains(d.id)) {
                            Navigator.of(context).pop();
                            widget.onOpenDock(d.id);
                          } else {
                            _join(d);
                          }
                        },
                        trailing: mine.contains(d.id)
                            ? const Text('Joined')
                            : _joining.contains(d.id)
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : FilledButton.tonal(
                                onPressed: () => _join(d),
                                child: const Text('Join'),
                              ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}

/// A dock: its info and channel list. Channels are conversations of kind
/// `channel`; public docks are not end-to-end encrypted and say so.
class DockPage extends ConsumerWidget {
  const DockPage({
    super.key,
    required this.dockId,
    required this.onOpenChat,
    this.selectedChatId,
    this.onBack,
  });
  final String dockId;
  final String? selectedChatId;
  final void Function(String chatId) onOpenChat;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final dock = ref.watch(dockByIdProvider(dockId));
    final items = ref.watch(chatItemsProvider).value ?? const <ChatItem>[];
    if (dock == null) {
      return Scaffold(
        appBar: AppBar(
          leading: onBack == null ? null : BackButton(onPressed: onBack),
        ),
        body: ref.watch(docksProvider).isLoading
            ? const SkeletonList(count: 6)
            : const EmptyState(
                icon: Icons.groups_2_outlined,
                title: 'Dock not found',
                body: 'You may have left this dock.',
              ),
      );
    }
    final channels = items.where((i) => i.chat.dockId == dockId).toList()
      ..sort((a, b) {
        int pos(ChatItem i) => dock.channels
            .firstWhere(
              (c) => c.id == i.chat.id,
              orElse: () => const DockChannel(
                id: '',
                dockId: '',
                name: '',
                position: 9999,
              ),
            )
            .position;
        return pos(a).compareTo(pos(b));
      });
    final canManage = dock.myRole == 'owner' || dock.myRole == 'admin';
    return Scaffold(
      backgroundColor: p.bg,
      appBar: AppBar(
        leading: onBack == null ? null : BackButton(onPressed: onBack),
        title: Text(dock.name),
        actions: [
          PopupMenuButton<String>(
            tooltip: 'Dock options',
            onSelected: (v) async {
              try {
                switch (v) {
                  case 'invite':
                    final r = await ref
                        .read(apiClientProvider)
                        .post<Map<String, dynamic>>('/v1/docks/$dockId/invite');
                    final code = r['invite_code'] as String? ?? '';
                    await Clipboard.setData(ClipboardData(text: code));
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Invite code $code copied.')),
                      );
                    }
                  case 'leave':
                    final ok = await showDialog<bool>(
                      context: context,
                      builder: (c) => AlertDialog(
                        title: Text('Leave ${dock.name}?'),
                        content: const Text(
                          'You can rejoin a public dock any time. Private docks need a new invite.',
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.of(c).pop(false),
                            child: const Text('Cancel'),
                          ),
                          FilledButton(
                            onPressed: () => Navigator.of(c).pop(true),
                            child: const Text('Leave'),
                          ),
                        ],
                      ),
                    );
                    if (ok == true) {
                      await ref.read(docksProvider.notifier).leave(dockId);
                      onBack?.call();
                    }
                  case 'report':
                    if (context.mounted) {
                      await showReportDialog(
                        context,
                        ref,
                        kind: 'dock',
                        id: dockId,
                        label: dock.name,
                      );
                    }
                }
              } on Object catch (e) {
                if (context.mounted) showError(context, e);
              }
            },
            itemBuilder: (_) => [
              if (canManage)
                const PopupMenuItem(
                  value: 'invite',
                  child: Text('Copy invite code'),
                ),
              if (dock.myRole != 'owner')
                const PopupMenuItem(value: 'leave', child: Text('Leave dock')),
              const PopupMenuItem(value: 'report', child: Text('Report dock')),
            ],
          ),
        ],
      ),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.all(Space.s4),
            child: Row(
              children: [
                Avatar(
                  name: dock.name,
                  url: dock.iconUrl,
                  size: 56,
                  square: true,
                ),
                const SizedBox(width: Space.s4),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('@${dock.handle}', style: TextStyle(color: p.text3)),
                      Text(
                        '${dock.memberCount} ${dock.memberCount == 1 ? 'member' : 'members'}${dock.myRole == null ? '' : ' · ${dock.myRole}'}',
                      ),
                      const SizedBox(height: Space.s1),
                      Row(
                        children: [
                          Icon(
                            Icons.lock_open_rounded,
                            size: 12,
                            color: p.text3,
                          ),
                          const SizedBox(width: Space.s1),
                          Flexible(
                            child: Text(
                              'Not end-to-end encrypted',
                              style: TextStyle(color: p.text3, fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if ((dock.description ?? '').trim().isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.s4,
                0,
                Space.s4,
                Space.s3,
              ),
              child: Text(
                dock.description!.trim(),
                style: TextStyle(color: p.text2),
              ),
            ),
          if (dock.memberCount >= dockMemberCap)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.s4,
                0,
                Space.s4,
                Space.s3,
              ),
              child: Text(
                'This dock is at the $dockMemberCap member limit. Paid plans with bigger docks are coming.',
                style: TextStyle(color: p.warning),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              Space.s4,
              Space.s3,
              Space.s4,
              Space.s1,
            ),
            child: Text(
              'Channels',
              style: Theme.of(context).textTheme.labelLarge
                  ?.copyWith(color: p.text3),
            ),
          ),
          if (channels.isEmpty)
            const Padding(
              padding: EdgeInsets.all(Space.s4),
              child: Text('No channels you can see yet.'),
            ),
          for (final c in channels)
            ListTile(
              selected: c.chat.id == selectedChatId,
              selectedTileColor: p.surface2,
              leading: Icon(Icons.tag_rounded, color: p.text2),
              title: Text(
                c.title,
                style: TextStyle(
                  fontWeight: c.chat.unread > 0 && c.chat.notifyMode != 'mute'
                      ? FontWeight.w700
                      : FontWeight.w400,
                ),
              ),
              trailing: c.chat.unread > 0 && c.chat.notifyMode != 'mute'
                  ? Badge(
                      label: Text(
                        '${c.chat.unread > 99 ? '99+' : c.chat.unread}',
                      ),
                      backgroundColor: p.accentSolid,
                    )
                  : null,
              onTap: () => onOpenChat(c.chat.id),
            ),
        ],
      ),
    );
  }
}
