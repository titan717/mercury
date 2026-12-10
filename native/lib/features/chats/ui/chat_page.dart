import 'dart:async';

import 'package:collection/collection.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/db/database.dart' show Message;
import '../../../core/models/message.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/states.dart';
import '../../e2ee/e2ee_service.dart';
import '../../notifications/notification_service.dart';
import '../../profile/profile_sheet.dart';
import '../../safety/report_dialog.dart';
import '../state/chat_list.dart';
import '../state/chat_session.dart';
import 'composer.dart';
import 'message_tile.dart';

typedef MsgKey = ({String chatId, int limit});

final messagesProvider = StreamProvider.autoDispose
    .family<List<Message>, MsgKey>((ref, k) {
      final s = ref.watch(chatSessionProvider);
      if (s == null) return Stream.value(const []);
      return s.store.watchMessages(k.chatId, limit: k.limit);
    });

/// Typing users per chat, expiring after 6 s.
final typingProvider = StreamProvider.autoDispose.family<List<String>, String>((
  ref,
  chatId,
) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const []);
  final until = <String, DateTime>{};
  final ctl = StreamController<List<String>>();
  void emit() {
    final now = DateTime.now();
    until.removeWhere((_, t) => t.isBefore(now));
    ctl.add(until.keys.toList());
  }

  final sub = s.sync.typing
      .where((t) => t.chatId == chatId && t.userId != s.userId)
      .listen((t) {
        until[t.userId] = DateTime.now().add(const Duration(seconds: 6));
        emit();
      });
  final timer = Timer.periodic(const Duration(seconds: 2), (_) => emit());
  ref.onDispose(() {
    sub.cancel();
    timer.cancel();
    ctl.close();
  });
  return ctl.stream;
});

const quickReactions = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

class ChatPage extends ConsumerStatefulWidget {
  const ChatPage({
    super.key,
    required this.chatId,
    required this.onOpenChat,
    this.onBack,
    this.onOpenDock,
  });
  final String chatId;
  final void Function(String chatId) onOpenChat;
  final VoidCallback? onBack;
  final void Function(String dockId)? onOpenDock;

  @override
  ConsumerState<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends ConsumerState<ChatPage> {
  static const _page = 50;
  final _scroll = ScrollController();
  final _composer = GlobalKey<ComposerState>();
  int _limit = _page;
  bool _loadingOlder = false;
  bool _firstLoad = true;
  Object? _error;
  MsgView? _reply;
  MsgView? _editing;
  String? _lastRead;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    _notifier = ref.read(activeChatProvider.notifier);
    _setActive();
    _loadNewest();
  }

  late final ActiveChat _notifier;

  void _setActive() {
    final id = widget.chatId;
    Future.microtask(() {
      _notifier.set(id);
      unawaited(ref.read(notificationServiceProvider).clearChat(id));
    });
  }

  @override
  void didUpdateWidget(ChatPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.chatId != widget.chatId) {
      _limit = _page;
      _reply = _editing = null;
      _lastRead = null;
      _firstLoad = true;
      _error = null;
      _setActive();
      _loadNewest();
    }
  }

  @override
  void dispose() {
    final id = widget.chatId;
    Future.microtask(() => _notifier.clear(id));
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _loadNewest() async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    try {
      await s.sync.loadPage(widget.chatId);
      if (mounted) setState(() => _error = null);
    } on Object catch (e) {
      // Cached messages still show; only surface the error when there are none.
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _firstLoad = false);
    }
  }

  void _onScroll() {
    if (!_scroll.hasClients) return;
    if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 800) {
      _loadOlder();
    }
  }

  Future<void> _loadOlder() async {
    if (_loadingOlder) return;
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    _loadingOlder = true;
    try {
      final have = await s.store.messageCount(widget.chatId);
      if (have <= _limit && s.sync.hasOlder(widget.chatId)) {
        await s.sync.loadPage(widget.chatId, older: true);
      }
      final now = await s.store.messageCount(widget.chatId);
      if (mounted && now > _limit) setState(() => _limit += _page);
    } on Object {
      // Scrolling again retries.
    } finally {
      _loadingOlder = false;
    }
  }

  void _markRead(List<MsgView> ms) {
    final newest = ms.where((m) => !m.isLocal).firstOrNull;
    if (newest == null || newest.id == _lastRead) return;
    _lastRead = newest.id;
    final s = ref.read(chatSessionProvider);
    unawaited(
      s?.sync.markRead(widget.chatId, newest.id).catchError((Object _) {}),
    );
  }

  Future<void> _unlock() async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    final state = s.e2ee.state.value;
    if (state == E2eState.notSetUp) {
      await showDialog<void>(
        context: context,
        builder: (c) => const _SetUpEncryptionDialog(),
      );
      return;
    }
    final pw = await showDialog<String>(
      context: context,
      builder: (_) => const _UnlockDialog(),
    );
    if (pw == null || pw.isEmpty) return;
    final ok = await s.unlock(pw);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          ok
              ? 'Encrypted messages unlocked.'
              : 'That password didn’t unlock your key.',
        ),
      ),
    );
  }

  Future<void> _actions(MsgView m) async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    final mine = m.row.senderId == s.userId;
    final readable = m.body.state == BodyState.ok && !m.row.deleted;
    final failed = m.row.status == 'failed';
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (!m.isLocal && !m.row.deleted)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: Space.s4,
                  vertical: Space.s2,
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    for (final e in quickReactions)
                      Semantics(
                        button: true,
                        label: 'React $e',
                        child: InkWell(
                          borderRadius: BorderRadius.circular(Radii.pill),
                          onTap: () => Navigator.of(c).pop('react:$e'),
                          child: Padding(
                            padding: const EdgeInsets.all(Space.s2),
                            child: Text(
                              e,
                              style: const TextStyle(fontSize: 26),
                            ),
                          ),
                        ),
                      ),
                    IconButton(
                      tooltip: 'More reactions',
                      icon: const Icon(Icons.add_reaction_outlined),
                      onPressed: () => Navigator.of(c).pop('react:+'),
                    ),
                  ],
                ),
              ),
            if (failed) ...[
              ListTile(
                leading: const Icon(Icons.refresh_rounded),
                title: const Text('Retry'),
                onTap: () => Navigator.of(c).pop('retry'),
              ),
              ListTile(
                leading: const Icon(Icons.delete_outline_rounded),
                title: const Text('Discard'),
                onTap: () => Navigator.of(c).pop('discard'),
              ),
            ],
            if (!m.isLocal && !m.row.deleted)
              ListTile(
                leading: const Icon(Icons.reply_rounded),
                title: const Text('Reply'),
                onTap: () => Navigator.of(c).pop('reply'),
              ),
            if (readable && m.body.text.isNotEmpty)
              ListTile(
                leading: const Icon(Icons.copy_rounded),
                title: const Text('Copy text'),
                onTap: () => Navigator.of(c).pop('copy'),
              ),
            if (mine && readable && !m.isLocal)
              ListTile(
                leading: const Icon(Icons.edit_outlined),
                title: const Text('Edit'),
                onTap: () => Navigator.of(c).pop('edit'),
              ),
            if (mine && !m.isLocal && !m.row.deleted)
              ListTile(
                leading: const Icon(Icons.delete_outline_rounded),
                title: const Text('Delete'),
                onTap: () => Navigator.of(c).pop('delete'),
              ),
            if (!mine && !m.isLocal)
              ListTile(
                leading: Icon(Icons.flag_outlined, color: c.palette.danger),
                title: Text(
                  'Report message',
                  style: TextStyle(color: c.palette.danger),
                ),
                onTap: () => Navigator.of(c).pop('report'),
              ),
          ],
        ),
      ),
    );
    if (choice == null || !mounted) return;
    try {
      switch (choice) {
        case 'react:+':
          final e = await pickEmoji(context);
          if (e != null) await s.react(m.id, e, on: true);
        case final c when c.startsWith('react:'):
          final e = c.substring(6);
          final on =
              !(m.reactions
                      .firstWhereOrNull((r) => r.emoji == e)
                      ?.userIds
                      .contains(s.userId) ??
                  false);
          await s.react(m.id, e, on: on);
        case 'retry':
          await s.outbox.retry(m.row.clientMsgId!);
        case 'discard':
          await s.outbox.discard(m.row.clientMsgId!);
        case 'reply':
          setState(() {
            _editing = null;
            _reply = m;
          });
        case 'copy':
          await Clipboard.setData(ClipboardData(text: m.body.text));
        case 'edit':
          setState(() {
            _reply = null;
            _editing = m;
          });
        case 'delete':
          final ok = await showDialog<bool>(
            context: context,
            builder: (c) => AlertDialog(
              title: const Text('Delete message?'),
              content: const Text(
                'It will be removed for everyone in this chat.',
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(c).pop(false),
                  child: const Text('Cancel'),
                ),
                FilledButton(
                  onPressed: () => Navigator.of(c).pop(true),
                  child: const Text('Delete'),
                ),
              ],
            ),
          );
          if (ok == true) await s.deleteMessage(m.id);
        case 'report':
          if (mounted) {
            await showReportDialog(
              context,
              ref,
              kind: 'message',
              id: m.id,
              label: 'message',
            );
          }
      }
    } on Object catch (e) {
      if (mounted) showError(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final item = ref.watch(chatItemProvider(widget.chatId));
    final s = ref.watch(chatSessionProvider);
    final me = s?.userId;
    final async = ref.watch(
      messagesProvider((chatId: widget.chatId, limit: _limit)),
    );
    final e2e = ref.watch(e2eChatsProvider).value?[widget.chatId] ?? false;
    final e2eState = ref.watch(e2eStateProvider).value ?? E2eState.unknown;
    final typing = ref.watch(typingProvider(widget.chatId)).value ?? const [];
    final users = ref.watch(usersProvider).value ?? const {};

    if (item == null) {
      return Scaffold(
        appBar: AppBar(
          leading: widget.onBack == null
              ? null
              : BackButton(onPressed: widget.onBack),
        ),
        body: ref.watch(chatListProvider).isLoading
            ? const SkeletonList(count: 8)
            : const EmptyState(
                icon: Icons.forum_outlined,
                title: 'Chat not found',
                body: 'You may have left this chat, or it was removed.',
              ),
      );
    }

    final header = _ChatHeader(
      item: item,
      e2e: e2e,
      typing: [
        for (final id in typing)
          users[id] == null ? 'Someone' : displayName(users[id]!),
      ],
      onBack: widget.onBack,
      onTitle: () {
        if (item.isDm && item.peer != null) {
          showProfileSheet(
            context,
            item.peer!.id,
            onOpenChat: widget.onOpenChat,
          );
        } else if (item.dock != null) {
          widget.onOpenDock?.call(item.dock!.id);
        }
      },
      onMode: (mode) async {
        try {
          await s?.setNotifyMode(widget.chatId, mode);
        } on Object catch (e) {
          if (context.mounted) showError(context, e);
        }
      },
      onReport: item.isDm && item.peer != null
          ? () => showReportDialog(
              context,
              ref,
              kind: 'user',
              id: item.peer!.id,
              label: displayName(item.peer!),
            )
          : () => showReportDialog(
              context,
              ref,
              kind: 'conversation',
              id: widget.chatId,
              label: 'chat',
            ),
    );

    final list = async.when(
      loading: () => const SkeletonList(count: 10),
      error: (e, _) =>
          ErrorRetry(error: e, onRetry: () => ref.invalidate(messagesProvider)),
      data: (rows) {
        if (rows.isEmpty) {
          if (_firstLoad) return const SkeletonList(count: 10);
          if (_error != null) {
            return ErrorRetry(error: _error!, onRetry: _loadNewest);
          }
          return EmptyState(
            icon: Icons.waving_hand_outlined,
            title: 'Say hello',
            body: item.isDm
                ? 'This is the start of your conversation with ${item.title}.'
                : 'No messages in ${item.title} yet.',
          );
        }
        final ms = [for (final r in rows) MsgView(r)];
        final byId = {for (final m in ms) m.id: m};
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _markRead(ms);
        });
        return Scrollbar(
          controller: _scroll,
          child: ListView.builder(
            controller: _scroll,
            reverse: true,
            padding: const EdgeInsets.only(bottom: Space.s2, top: Space.s4),
            itemCount: ms.length + 1,
            itemBuilder: (_, i) {
              if (i == ms.length) {
                final more = s?.sync.hasOlder(widget.chatId) ?? false;
                return more
                    ? const Padding(
                        padding: EdgeInsets.all(Space.s4),
                        child: Center(
                          child: SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        ),
                      )
                    : const SizedBox(height: Space.s4);
              }
              final m = ms[i];
              final older = i + 1 < ms.length ? ms[i + 1] : null;
              final newDay = older == null || !_sameDay(older.at, m.at);
              final header =
                  newDay ||
                  older.row.senderId != m.row.senderId ||
                  m.at.difference(older.at) > const Duration(minutes: 5) ||
                  m.body.replyTo != null;
              return Column(
                key: ValueKey(m.row.clientMsgId ?? m.id),
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (newDay) DaySeparator(m.at),
                  MessageTile(
                    m: m,
                    me: me,
                    showHeader: header,
                    replied: m.body.replyTo == null
                        ? null
                        : byId[m.body.replyTo],
                    highlight: _editing?.id == m.id || _reply?.id == m.id,
                    onSender: () => showProfileSheet(
                      context,
                      m.row.senderId,
                      onOpenChat: widget.onOpenChat,
                    ),
                    onActions: () => _actions(m),
                    onReact: (e, on) async {
                      try {
                        await s?.react(m.id, e, on: on);
                      } on Object catch (err) {
                        if (context.mounted) showError(context, err);
                      }
                    },
                    onRetry: () => s?.outbox.retry(m.row.clientMsgId ?? ''),
                    onUnlock: _unlock,
                  ),
                ],
              );
            },
          ),
        );
      },
    );

    return Scaffold(
      backgroundColor: p.bg,
      body: Column(
        children: [
          header,
          if (item.canBeE2e &&
              (e2eState == E2eState.needsPassword ||
                  e2eState == E2eState.notSetUp))
            _E2eBanner(state: e2eState, onTap: _unlock),
          Expanded(child: list),
          Composer(
            key: _composer,
            chatId: widget.chatId,
            replyTo: _reply,
            editing: _editing,
            placeholder:
                'Message ${item.isChannel ? '#${item.title}' : item.title}',
            onClearContext: () => setState(() => _reply = _editing = null),
          ),
        ],
      ),
    );
  }

  static bool _sameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;
}

class _ChatHeader extends ConsumerWidget {
  const _ChatHeader({
    required this.item,
    required this.e2e,
    required this.typing,
    required this.onTitle,
    required this.onMode,
    required this.onReport,
    this.onBack,
  });

  final ChatItem item;
  final bool e2e;
  final List<String> typing;
  final VoidCallback onTitle;
  final void Function(String mode) onMode;
  final VoidCallback onReport;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final online = item.peer == null
        ? null
        : ref.watch(presenceProvider).value?[item.peer!.id];
    final mode = item.chat.notifyMode;
    final sub = typing.isNotEmpty
        ? Text(
            typing.length == 1
                ? '${typing.first} is typing…'
                : '${typing.length} people are typing…',
            style: TextStyle(color: p.accent, fontSize: 12),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                e2e ? Icons.lock_rounded : Icons.lock_open_rounded,
                size: 12,
                color: e2e ? p.success : p.text3,
              ),
              const SizedBox(width: Space.s1),
              Flexible(
                child: Text(
                  e2e ? 'End-to-end encrypted' : 'Not end-to-end encrypted',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: e2e ? p.success : p.text3,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          );
    return Material(
      color: p.bg,
      child: SafeArea(
        bottom: false,
        child: Container(
          height: Layout.header,
          decoration: BoxDecoration(
            border: Border(bottom: BorderSide(color: p.border)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: Space.s2),
          child: Row(
            children: [
              if (onBack != null) BackButton(onPressed: onBack),
              Expanded(
                child: Semantics(
                  button: true,
                  label:
                      '${item.title}, ${e2e ? 'end-to-end encrypted' : 'not end-to-end encrypted'}',
                  child: InkWell(
                    borderRadius: BorderRadius.circular(Radii.md),
                    onTap: onTitle,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: Space.s2,
                        vertical: Space.s1,
                      ),
                      child: Row(
                        children: [
                          item.isChannel
                              ? Icon(Icons.tag_rounded, color: p.text2)
                              : Avatar(
                                  name: item.title,
                                  url: item.avatarUrl,
                                  size: 36,
                                  online: online,
                                ),
                          const SizedBox(width: Space.s3),
                          Expanded(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 16,
                                  ),
                                ),
                                sub,
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              if (mode != 'all')
                Icon(
                  mode == 'mute'
                      ? Icons.notifications_off_outlined
                      : Icons.alternate_email_rounded,
                  size: 18,
                  color: p.text3,
                  semanticLabel: mode == 'mute' ? 'Muted' : 'Mentions only',
                ),
              PopupMenuButton<String>(
                tooltip: 'Chat options',
                onSelected: (v) => v == 'report' ? onReport() : onMode(v),
                itemBuilder: (_) => [
                  CheckedPopupMenuItem(
                    value: 'all',
                    checked: mode == 'all',
                    child: const Text('All messages'),
                  ),
                  CheckedPopupMenuItem(
                    value: 'mentions',
                    checked: mode == 'mentions',
                    child: const Text('Mentions only'),
                  ),
                  CheckedPopupMenuItem(
                    value: 'mute',
                    checked: mode == 'mute',
                    child: const Text('Mute'),
                  ),
                  const PopupMenuDivider(),
                  const PopupMenuItem(value: 'report', child: Text('Report')),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _E2eBanner extends StatelessWidget {
  const _E2eBanner({required this.state, required this.onTap});
  final E2eState state;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final setUp = state == E2eState.notSetUp;
    return Material(
      color: p.warning.withValues(alpha: 0.12),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s4,
            vertical: Space.s3,
          ),
          child: Row(
            children: [
              Icon(Icons.key_rounded, size: 18, color: p.warning),
              const SizedBox(width: Space.s3),
              Expanded(
                child: Text(
                  setUp
                      ? 'Set up encryption to read and send end-to-end encrypted messages.'
                      : 'Enter your password to unlock encrypted messages on this device.',
                  style: TextStyle(color: p.text),
                ),
              ),
              Text(
                setUp ? 'Set up' : 'Unlock',
                style: TextStyle(color: p.accent, fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _UnlockDialog extends StatefulWidget {
  const _UnlockDialog();
  @override
  State<_UnlockDialog> createState() => _UnlockDialogState();
}

class _UnlockDialogState extends State<_UnlockDialog> {
  final _c = TextEditingController();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Unlock encrypted messages'),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Your encryption key is protected by your account password. It never leaves this device unencrypted.',
        ),
        const SizedBox(height: Space.s3),
        TextField(
          controller: _c,
          obscureText: true,
          autofocus: true,
          autofillHints: const [AutofillHints.password],
          decoration: const InputDecoration(labelText: 'Password'),
          onSubmitted: (v) => Navigator.of(context).pop(v),
        ),
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('Cancel'),
      ),
      FilledButton(
        onPressed: () => Navigator.of(context).pop(_c.text),
        child: const Text('Unlock'),
      ),
    ],
  );
}

class _SetUpEncryptionDialog extends StatelessWidget {
  const _SetUpEncryptionDialog();
  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Set up encryption'),
    content: const Text(
      'End-to-end encryption needs an account password to protect your key. '
      'Your account signs in with Google only, so encryption isn’t set up yet. '
      'Use “Forgot password” on the sign-in screen to add a password, then sign in here with it. '
      'Until then, encrypted messages stay locked on this device.',
    ),
    actions: [
      FilledButton(
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('OK'),
      ),
    ],
  );
}
