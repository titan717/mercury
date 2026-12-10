import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/ui/states.dart';
import '../../../core/ui/time_format.dart';
import '../state/ai_chats.dart';
import '../state/ai_presets.dart';
import 'ai_providers_section.dart';
import 'model_selector.dart';

bool get _isDesktop =>
    !kIsWeb &&
    (defaultTargetPlatform == TargetPlatform.windows ||
        defaultTargetPlatform == TargetPlatform.macOS ||
        defaultTargetPlatform == TargetPlatform.linux);

/// AI tab: chat list and the selected conversation (side by side when wide).
class AiPage extends ConsumerWidget {
  const AiPage({super.key, this.chatId, this.onBack});
  final String? chatId;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wide = MediaQuery.sizeOf(context).width >= Layout.wide;
    void open(String id) => context.go('/ai/$id');
    Future<void> create() async {
      final c = await ref.read(aiChatsProvider.notifier).create();
      if (context.mounted) open(c.id);
    }

    if (wide) {
      return Row(
        children: [
          SizedBox(
            width: Layout.list,
            child: AiChatList(selectedId: chatId, onOpen: open, onNew: create),
          ),
          VerticalDivider(width: 1, color: context.palette.border),
          Expanded(
            child: chatId == null
                ? EmptyState(
                    icon: Icons.auto_awesome_outlined,
                    title: 'Chat with Grace',
                    body:
                        'Ask anything. Uses your own OpenRouter or Gemini key.',
                    action: FilledButton.icon(
                      onPressed: create,
                      icon: const Icon(Icons.add_rounded),
                      label: const Text('New chat'),
                    ),
                  )
                : AiConversation(key: ValueKey(chatId), chatId: chatId!),
          ),
        ],
      );
    }
    if (chatId != null) {
      return AiConversation(
        key: ValueKey(chatId),
        chatId: chatId!,
        onBack: onBack ?? () => context.go('/ai'),
      );
    }
    return AiChatList(onOpen: open, onNew: create);
  }
}

class AiChatList extends ConsumerWidget {
  const AiChatList({
    super.key,
    this.selectedId,
    required this.onOpen,
    required this.onNew,
  });
  final String? selectedId;
  final void Function(String) onOpen;
  final VoidCallback onNew;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final chats = ref.watch(aiChatsProvider);
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(
        title: const Text('AI'),
        actions: [
          IconButton(
            tooltip: 'New AI chat',
            onPressed: onNew,
            icon: const Icon(Icons.edit_square),
          ),
        ],
      ),
      body: chats.when(
        loading: () => const SkeletonList(avatar: false),
        error: (e, _) => ErrorRetry(
          error: e,
          onRetry: () => ref.invalidate(aiChatsProvider),
        ),
        data: (list) {
          if (list.isEmpty) {
            return EmptyState(
              icon: Icons.auto_awesome_outlined,
              title: 'No AI chats yet',
              body: 'Start a chat with Grace. AI chats stay on this device.',
              action: FilledButton.icon(
                onPressed: onNew,
                icon: const Icon(Icons.add_rounded),
                label: const Text('New chat'),
              ),
            );
          }
          return ListView.builder(
            itemCount: list.length,
            itemBuilder: (_, i) {
              final c = list[i];
              return ListTile(
                selected: c.id == selectedId,
                selectedTileColor: p.surface2,
                leading: CircleAvatar(
                  backgroundColor: p.surface3,
                  child: Icon(Icons.auto_awesome, size: 20, color: p.accent),
                ),
                title: Text(
                  c.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(
                  c.model,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: Text(
                  shortTime(c.updatedAt),
                  style: TextStyle(color: p.text3, fontSize: 12),
                ),
                onTap: () => onOpen(c.id),
                onLongPress: () => _chatMenu(context, ref, c),
              );
            },
          );
        },
      ),
    );
  }
}

Future<void> _chatMenu(BuildContext context, WidgetRef ref, AiChat c) async {
  final action = await showModalBottomSheet<String>(
    context: context,
    showDragHandle: true,
    builder: (ctx) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('Rename'),
            onTap: () => Navigator.pop(ctx, 'rename'),
          ),
          ListTile(
            leading: Icon(Icons.delete_outline, color: ctx.palette.danger),
            title: Text('Delete', style: TextStyle(color: ctx.palette.danger)),
            onTap: () => Navigator.pop(ctx, 'delete'),
          ),
        ],
      ),
    ),
  );
  if (!context.mounted || action == null) return;
  final ctl = ref.read(aiChatsProvider.notifier);
  if (action == 'rename') {
    final t = TextEditingController(text: c.title);
    final name = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Rename chat'),
        content: TextField(
          controller: t,
          autofocus: true,
          onSubmitted: (v) => Navigator.pop(ctx, v),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, t.text),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (name != null) ctl.rename(c.id, name);
  } else if (action == 'delete') {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete this chat?'),
        content: const Text('It is removed from this device.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok ?? false) {
      ctl.delete(c.id);
      if (context.mounted) context.go('/ai');
    }
  }
}

class AiConversation extends ConsumerStatefulWidget {
  const AiConversation({super.key, required this.chatId, this.onBack});
  final String chatId;
  final VoidCallback? onBack;
  @override
  ConsumerState<AiConversation> createState() => _AiConversationState();
}

class _AiConversationState extends ConsumerState<AiConversation> {
  final _input = TextEditingController();
  late final FocusNode _focus = FocusNode(onKeyEvent: _onKey);

  @override
  void dispose() {
    _input.dispose();
    _focus.dispose();
    super.dispose();
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent e) {
    if (e is KeyDownEvent &&
        _isDesktop &&
        e.logicalKey == LogicalKeyboardKey.enter &&
        !HardwareKeyboard.instance.isShiftPressed) {
      _send();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  void _send() {
    final t = _input.text;
    if (t.trim().isEmpty) return;
    _input.clear();
    unawaited(ref.read(aiChatsProvider.notifier).send(widget.chatId, t));
  }

  Future<void> _pickModel(AiChat c) async {
    final r = await showModelSelector(
      context,
      provider: c.provider,
      current: c.model,
    );
    if (r == null) return;
    ref.read(aiChatsProvider.notifier).setModel(c.id, r.$1, r.$2);
    await ref.read(aiSettingsProvider.notifier).setDefaultModel(r.$1, r.$2);
    await ref.read(aiSettingsProvider.notifier).setActive(r.$1);
  }

  @override
  Widget build(BuildContext context) {
    final loading = ref.watch(aiChatsProvider).isLoading;
    final c = ref.watch(aiChatProvider(widget.chatId));
    final p = context.palette;
    if (c == null) {
      return Scaffold(
        appBar: AppBar(
          leading: widget.onBack == null
              ? null
              : BackButton(onPressed: widget.onBack),
        ),
        body: loading
            ? const SkeletonList(avatar: false)
            : EmptyState(
                icon: Icons.search_off_rounded,
                title: 'Chat not found',
                body: 'It may have been deleted on this device.',
                action: TextButton(
                  onPressed: () => context.go('/ai'),
                  child: const Text('Back to AI chats'),
                ),
              ),
      );
    }
    final effort = ref.watch(aiSettingsProvider).value?.effort;
    final items = c.items.reversed.toList();
    return Scaffold(
      appBar: AppBar(
        leading: widget.onBack == null
            ? null
            : BackButton(onPressed: widget.onBack),
        titleSpacing: widget.onBack == null ? Space.s4 : 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis),
            Row(
              children: [
                Icon(Icons.lock_open_rounded, size: 12, color: p.text3),
                const SizedBox(width: Space.s1),
                Text(
                  'Not end-to-end encrypted',
                  style: TextStyle(fontSize: 12, color: p.text3),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Chat options',
            icon: const Icon(Icons.more_vert_rounded),
            onPressed: () => _chatMenu(context, ref, c),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: items.isEmpty
                ? const EmptyState(
                    icon: Icons.auto_awesome_outlined,
                    title: 'Ask Grace anything',
                    body: 'Pick a model and effort below. Replies stream in as they are written.',
                  )
                : ListView.builder(
                    reverse: true,
                    padding: const EdgeInsets.symmetric(
                      horizontal: Space.s4,
                      vertical: Space.s3,
                    ),
                    itemCount: items.length,
                    itemBuilder: (_, i) => _AiBubble(
                      item: items[i],
                      last: i == 0,
                      onRetry: () =>
                          ref.read(aiChatsProvider.notifier).retry(c.id),
                    ),
                  ),
          ),
          Material(
            color: p.bg,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  Space.s3,
                  Space.s2,
                  Space.s3,
                  Space.s3,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: ActionChip(
                            avatar: const Icon(Icons.memory_rounded, size: 16),
                            label: Text(
                              c.model,
                              overflow: TextOverflow.ellipsis,
                            ),
                            tooltip: 'Choose model',
                            onPressed: () => _pickModel(c),
                          ),
                        ),
                        const SizedBox(width: Space.s2),
                        ActionChip(
                          avatar: const Icon(Icons.speed_rounded, size: 16),
                          label: Text(effort?.label ?? 'Effort'),
                          tooltip: 'Effort',
                          onPressed: () => showEffortSheet(context),
                        ),
                      ],
                    ),
                    const SizedBox(height: Space.s2),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _input,
                            focusNode: _focus,
                            minLines: 1,
                            maxLines: 6,
                            textInputAction: _isDesktop
                                ? TextInputAction.newline
                                : TextInputAction.send,
                            onSubmitted: (_) => _send(),
                            decoration: const InputDecoration(
                              hintText: 'Message Grace',
                            ),
                          ),
                        ),
                        const SizedBox(width: Space.s2),
                        c.busy
                            ? IconButton.filledTonal(
                                tooltip: 'Stop',
                                onPressed: () => ref
                                    .read(aiChatsProvider.notifier)
                                    .stop(c.id),
                                icon: const Icon(Icons.stop_rounded),
                              )
                            : IconButton.filled(
                                tooltip: 'Send',
                                onPressed: _send,
                                icon: const Icon(Icons.arrow_upward_rounded),
                              ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AiBubble extends StatelessWidget {
  const _AiBubble({
    required this.item,
    required this.last,
    required this.onRetry,
  });
  final AiItem item;
  final bool last;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final t = Theme.of(context).textTheme;
    if (item.isUser) {
      return Align(
        alignment: Alignment.centerRight,
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: Space.s1),
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s4,
            vertical: Space.s3,
          ),
          constraints: const BoxConstraints(maxWidth: 560),
          decoration: BoxDecoration(
            color: p.accentSolid,
            borderRadius: BorderRadius.circular(Radii.bubble),
          ),
          child: SelectableText(item.text, style: TextStyle(color: p.onAccent)),
        ),
      );
    }
    final missingKey = item.error == 'missing_key';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Space.s2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.auto_awesome, size: 16, color: p.accent),
              const SizedBox(width: Space.s2),
              Text('Grace', style: t.labelLarge),
              if (item.model != null) ...[
                const SizedBox(width: Space.s2),
                Flexible(
                  child: Text(
                    item.model!,
                    overflow: TextOverflow.ellipsis,
                    style: t.labelSmall?.copyWith(color: p.text3),
                  ),
                ),
              ],
            ],
          ),
          if (item.reasoning.isNotEmpty)
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                dense: true,
                title: Text(
                  'Reasoning',
                  style: t.labelMedium?.copyWith(color: p.text2),
                ),
                children: [
                  SelectableText(
                    item.reasoning,
                    style: t.bodySmall?.copyWith(color: p.text2),
                  ),
                ],
              ),
            ),
          const SizedBox(height: Space.s1),
          if (item.text.isNotEmpty)
            SelectableText(item.text, style: t.bodyMedium),
          if (item.status == AiItemStatus.streaming && item.text.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Space.s2),
              child: Skeleton(width: 180, height: 12),
            ),
          if (item.status == AiItemStatus.stopped)
            Padding(
              padding: const EdgeInsets.only(top: Space.s1),
              child: Text(
                'Stopped',
                style: t.labelSmall?.copyWith(color: p.text3),
              ),
            ),
          if (item.status == AiItemStatus.error)
            Padding(
              padding: const EdgeInsets.only(top: Space.s2),
              child: missingKey
                  ? Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: Space.s2,
                      children: [
                        Text(
                          'Add your provider key to talk to Grace.',
                          style: TextStyle(color: p.warning),
                        ),
                        FilledButton.tonal(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => const AiProvidersScreen(),
                            ),
                          ),
                          child: const Text('Add key'),
                        ),
                      ],
                    )
                  : _ErrorLine(
                      message: item.error ?? 'Something went wrong.',
                      retryAfter: item.retryAfter,
                      onRetry: last ? onRetry : null,
                    ),
            ),
        ],
      ),
    );
  }
}

/// Error with Retry; waits out a 429 Retry-After before enabling it.
class _ErrorLine extends StatefulWidget {
  const _ErrorLine({required this.message, this.retryAfter, this.onRetry});
  final String message;
  final Duration? retryAfter;
  final VoidCallback? onRetry;
  @override
  State<_ErrorLine> createState() => _ErrorLineState();
}

class _ErrorLineState extends State<_ErrorLine> {
  Timer? _timer;
  int _left = 0;

  @override
  void initState() {
    super.initState();
    _left = widget.retryAfter?.inSeconds ?? 0;
    if (_left > 0) {
      _timer = Timer.periodic(const Duration(seconds: 1), (t) {
        if (!mounted) return;
        setState(() => _left--);
        if (_left <= 0) t.cancel();
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: Space.s2,
      children: [
        Text(widget.message, style: TextStyle(color: p.danger)),
        if (widget.onRetry != null)
          TextButton(
            onPressed: _left > 0 ? null : widget.onRetry,
            child: Text(_left > 0 ? 'Retry in ${_left}s' : 'Retry'),
          ),
      ],
    );
  }
}
