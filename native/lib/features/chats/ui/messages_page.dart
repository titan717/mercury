import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/realtime/realtime_client.dart';
import '../../../core/ui/states.dart';
import '../state/chat_list.dart';
import '../state/chat_session.dart';
import 'chat_tile.dart';
import 'new_chat_sheet.dart';

/// Messages: All, DMs and Docks filters over one local list.
class MessagesPage extends ConsumerStatefulWidget {
  const MessagesPage({super.key, this.selectedId, this.onOpen});

  final String? selectedId;
  final void Function(String chatId)? onOpen;

  @override
  ConsumerState<MessagesPage> createState() => _MessagesPageState();
}

class _MessagesPageState extends ConsumerState<MessagesPage> {
  bool _loadedOnce = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _refresh());
  }

  Future<void> _refresh() async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    try {
      await s.sync.refreshChats();
      if (mounted) setState(() => _error = null);
    } on Object catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loadedOnce = true);
    }
  }

  void _open(String id) {
    final cb = widget.onOpen;
    if (cb != null) {
      cb(id);
    } else {
      context.push('/chat/$id');
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final filter = ref.watch(chatFilterProvider);
    final items = ref.watch(chatItemsProvider);
    final e2e = ref.watch(e2eChatsProvider).value ?? const {};
    final presence = ref.watch(presenceProvider).value ?? const {};
    final rt = ref.watch(rtStatusProvider).value;
    final list = (items.value ?? const <ChatItem>[]).where((i) {
      if (i.isAi) return false;
      return switch (filter) {
        ChatFilter.all => true,
        ChatFilter.dms => i.chat.kind == 'dm' || i.chat.kind == 'group',
        ChatFilter.docks => i.isChannel,
      };
    }).toList();

    Widget body;
    if (list.isEmpty && !_loadedOnce) {
      body = const SkeletonList();
    } else if (list.isEmpty && _error != null) {
      body = ErrorRetry(error: _error!, onRetry: _refresh);
    } else if (list.isEmpty) {
      body = EmptyState(
        icon: filter == ChatFilter.docks
            ? Icons.grid_view_rounded
            : Icons.forum_outlined,
        title: switch (filter) {
          ChatFilter.docks => 'No dock chats yet',
          ChatFilter.dms => 'No direct messages yet',
          ChatFilter.all => 'No chats yet',
        },
        body: filter == ChatFilter.docks
            ? 'Join a dock to see its channels here.'
            : 'Start a conversation with a friend.',
        action: filter == ChatFilter.docks
            ? FilledButton(
                onPressed: () => context.go('/docks'),
                child: const Text('Find docks'),
              )
            : FilledButton(
                onPressed: () => showNewChatSheet(context, ref, onOpen: _open),
                child: const Text('New message'),
              ),
      );
    } else {
      body = RefreshIndicator(
        onRefresh: _refresh,
        child: ListView.builder(
          padding: const EdgeInsets.fromLTRB(Space.s2, 0, Space.s2, Space.s4),
          itemCount: list.length,
          itemBuilder: (_, i) {
            final it = list[i];
            return ChatTile(
              key: ValueKey(it.chat.id),
              item: it,
              selected: it.chat.id == widget.selectedId,
              online: it.peer == null ? null : presence[it.peer!.id] == true,
              encrypted: e2e[it.chat.id],
              onTap: () => _open(it.chat.id),
            );
          },
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Space.s4,
            Space.s3,
            Space.s2,
            Space.s2,
          ),
          child: Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    'Messages',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
              ),
              if (rt == RtStatus.offline || rt == RtStatus.connecting)
                Padding(
                  padding: const EdgeInsets.only(right: Space.s2),
                  child: Tooltip(
                    message: rt == RtStatus.offline
                        ? 'Offline. Messages will send when you reconnect.'
                        : 'Connecting…',
                    child: Icon(
                      Icons.cloud_off_rounded,
                      size: 18,
                      color: p.text3,
                      semanticLabel: 'Offline',
                    ),
                  ),
                ),
              IconButton(
                tooltip: 'New message',
                icon: const Icon(Icons.edit_square),
                onPressed: () => showNewChatSheet(context, ref, onOpen: _open),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.s4),
          child: SegmentedButton<ChatFilter>(
            showSelectedIcon: false,
            segments: const [
              ButtonSegment(value: ChatFilter.all, label: Text('All')),
              ButtonSegment(value: ChatFilter.dms, label: Text('DMs')),
              ButtonSegment(value: ChatFilter.docks, label: Text('Docks')),
            ],
            selected: {filter},
            onSelectionChanged: (s) =>
                ref.read(chatFilterProvider.notifier).set(s.first),
          ),
        ),
        const SizedBox(height: Space.s2),
        Expanded(child: body),
      ],
    );
  }
}
