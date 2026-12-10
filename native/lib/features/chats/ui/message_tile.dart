import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/db/database.dart' show Message;
import '../../../core/models/message.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/time_format.dart';
import '../state/chat_list.dart';
import '../state/chat_session.dart';

/// Decoded view of a stored message row.
class MsgView {
  MsgView(this.row)
    : body = MessageBody.fromCache(row.body ?? ''),
      reactions = _reactions(row.reactions);

  final Message row;
  final MessageBody body;
  final List<Reaction> reactions;

  String get id => row.id;
  bool get isLocal => row.id.startsWith('local:');
  DateTime get at => DateTime.fromMillisecondsSinceEpoch(row.createdAt);

  static List<Reaction> _reactions(String raw) {
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<dynamic, dynamic>>()
          .map((m) => Reaction.fromJson(m.cast<String, dynamic>()))
          .where((r) => r.userIds.isNotEmpty)
          .toList();
    } on Object {
      return const [];
    }
  }
}

class MessageTile extends ConsumerWidget {
  const MessageTile({
    super.key,
    required this.m,
    required this.showHeader,
    required this.me,
    required this.onSender,
    required this.onActions,
    required this.onReact,
    required this.onRetry,
    required this.onUnlock,
    this.replied,
    this.highlight = false,
  });

  final MsgView m;
  final bool showHeader;
  final String? me;
  final VoidCallback onSender;
  final VoidCallback onActions;
  final void Function(String emoji, bool on) onReact;
  final VoidCallback onRetry;
  final VoidCallback onUnlock;
  final MsgView? replied;
  final bool highlight;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final users = ref.watch(usersProvider).value ?? const {};
    final sender = users[m.row.senderId];
    final name = sender == null ? 'Unknown' : displayName(sender);
    final mine = m.row.senderId == me;
    final status = m.row.status;
    final failed = status == 'failed';

    Widget content;
    if (m.row.deleted) {
      content = Text(
        'Message deleted',
        style: TextStyle(color: p.text3, fontStyle: FontStyle.italic),
      );
    } else if (m.body.state == BodyState.locked) {
      content = InkWell(
        onTap: onUnlock,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.lock_rounded, size: 14, color: p.text3),
            const SizedBox(width: Space.s1),
            Flexible(
              child: Text(
                'Encrypted message. Tap to unlock.',
                style: TextStyle(color: p.text3),
              ),
            ),
          ],
        ),
      );
    } else if (m.body.state == BodyState.unreadable) {
      content = Text(
        'This message can’t be shown on this device.',
        style: TextStyle(color: p.text3, fontStyle: FontStyle.italic),
      );
    } else {
      content = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (m.body.text.isNotEmpty)
            SelectableText(
              m.body.text,
              style: TextStyle(color: p.text, height: 1.35),
            ),
          if (m.body.attachments.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: Space.s1),
              child: Wrap(
                spacing: Space.s1,
                runSpacing: Space.s1,
                children: [
                  for (final a in m.body.attachments) _AttachmentView(a),
                ],
              ),
            ),
        ],
      );
    }

    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (showHeader)
          Semantics(
            button: true,
            label: 'Open profile of $name',
            child: InkWell(
              borderRadius: BorderRadius.circular(Radii.xs),
              onTap: onSender,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 2),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: Text(
                        name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: mine ? p.accent : p.text,
                        ),
                      ),
                    ),
                    const SizedBox(width: Space.s2),
                    Text(
                      clockTime(m.at),
                      style: TextStyle(color: p.text3, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ),
          ),
        if (replied != null)
          _ReplyQuote(
            replied!,
            users[replied!.row.senderId] == null
                ? ''
                : displayName(users[replied!.row.senderId]!),
          ),
        content,
        if (m.row.editedAt != null && !m.row.deleted)
          Text('(edited)', style: TextStyle(color: p.text3, fontSize: 11)),
        if (m.reactions.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: Space.s1),
            child: Wrap(
              spacing: Space.s1,
              runSpacing: Space.s1,
              children: [
                for (final r in m.reactions)
                  _ReactionChip(
                    r: r,
                    mine: r.userIds.contains(me),
                    onTap: () => onReact(r.emoji, !r.userIds.contains(me)),
                  ),
              ],
            ),
          ),
        if (failed)
          Padding(
            padding: const EdgeInsets.only(top: Space.s1),
            child: InkWell(
              onTap: onRetry,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.error_outline_rounded, size: 14, color: p.danger),
                  const SizedBox(width: Space.s1),
                  Text(
                    'Not sent. Tap to retry.',
                    style: TextStyle(color: p.danger, fontSize: 12),
                  ),
                ],
              ),
            ),
          ),
      ],
    );

    return Semantics(
      container: true,
      label: '$name, ${clockTime(m.at)}${_statusLabel(status, mine)}',
      child: GestureDetector(
        onLongPress: onActions,
        onSecondaryTap: onActions,
        child: AnimatedContainer(
          duration: Motion.med,
          color: highlight
              ? p.accent.withValues(alpha: 0.10)
              : Colors.transparent,
          padding: EdgeInsets.fromLTRB(
            Space.s4,
            showHeader ? Space.s3 : 2,
            Space.s3,
            2,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 40,
                child: showHeader
                    ? GestureDetector(
                        onTap: onSender,
                        child: Avatar(
                          name: name,
                          url: sender?.avatarUrl,
                          size: 36,
                        ),
                      )
                    : null,
              ),
              const SizedBox(width: Space.s3),
              Expanded(child: body),
              if (mine)
                Padding(
                  padding: const EdgeInsets.only(left: Space.s1, top: 2),
                  child: _StatusIcon(status),
                ),
            ],
          ),
        ),
      ),
    );
  }

  static String _statusLabel(String s, bool mine) {
    if (!mine) return '';
    return switch (s) {
      'queued' || 'sending' => ', sending',
      'failed' => ', failed to send',
      _ => ', sent',
    };
  }
}

class _StatusIcon extends StatelessWidget {
  const _StatusIcon(this.status);
  final String status;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return switch (status) {
      'queued' || 'sending' => Icon(
        Icons.schedule_rounded,
        size: 14,
        color: p.text3,
        semanticLabel: 'Sending',
      ),
      'failed' => Icon(
        Icons.error_rounded,
        size: 14,
        color: p.danger,
        semanticLabel: 'Failed',
      ),
      _ => Icon(
        Icons.check_rounded,
        size: 14,
        color: p.text3,
        semanticLabel: 'Sent',
      ),
    };
  }
}

class _ReactionChip extends StatelessWidget {
  const _ReactionChip({
    required this.r,
    required this.mine,
    required this.onTap,
  });
  final Reaction r;
  final bool mine;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Semantics(
      button: true,
      selected: mine,
      label: '${r.emoji} ${r.userIds.length}',
      child: InkWell(
        borderRadius: BorderRadius.circular(Radii.pill),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s2,
            vertical: 2,
          ),
          decoration: BoxDecoration(
            color: mine ? p.accent.withValues(alpha: 0.16) : p.surface2,
            borderRadius: BorderRadius.circular(Radii.pill),
            border: Border.all(color: mine ? p.accent : p.border),
          ),
          child: Text(
            '${r.emoji} ${r.userIds.length}',
            style: TextStyle(fontSize: 13, color: p.text),
          ),
        ),
      ),
    );
  }
}

class _ReplyQuote extends StatelessWidget {
  const _ReplyQuote(this.m, this.name);
  final MsgView m;
  final String name;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Container(
      margin: const EdgeInsets.only(bottom: Space.s1),
      padding: const EdgeInsets.only(left: Space.s2),
      decoration: BoxDecoration(
        border: Border(left: BorderSide(color: p.borderStrong, width: 2)),
      ),
      child: Text(
        '$name: ${m.row.deleted ? 'Message deleted' : m.body.preview}',
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(color: p.text3, fontSize: 12),
      ),
    );
  }
}

class _AttachmentView extends StatelessWidget {
  const _AttachmentView(this.a);
  final Attachment a;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final src = mediaUrl(a.url);
    final isImage = a.mime.startsWith('image/');
    if (!isImage || src == null) {
      return Container(
        padding: const EdgeInsets.all(Space.s2),
        decoration: BoxDecoration(
          color: p.surface2,
          borderRadius: BorderRadius.circular(Radii.md),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.insert_drive_file_rounded, size: 18),
            const SizedBox(width: Space.s2),
            Text(a.name ?? 'File'),
          ],
        ),
      );
    }
    final w = (a.width ?? 320).toDouble();
    final h = (a.height ?? 240).toDouble();
    final ratio = (w / h).clamp(0.5, 2.0);
    return ClipRRect(
      borderRadius: BorderRadius.circular(Radii.md),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 320, maxHeight: 320),
        child: AspectRatio(
          aspectRatio: ratio,
          child: Image.network(
            src,
            fit: BoxFit.cover,
            cacheWidth: 640,
            semanticLabel: a.name ?? 'Image',
            loadingBuilder: (c, child, progress) =>
                progress == null ? child : ColoredBox(color: p.surface2),
            errorBuilder: (_, _, _) => ColoredBox(
              color: p.surface2,
              child: Icon(Icons.broken_image_rounded, color: p.text3),
            ),
          ),
        ),
      ),
    );
  }
}

/// Day separator between messages.
class DaySeparator extends StatelessWidget {
  const DaySeparator(this.day, {super.key});
  final DateTime day;
  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: Space.s4,
        vertical: Space.s3,
      ),
      child: Row(
        children: [
          Expanded(child: Divider(color: p.border)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.s3),
            child: Text(
              dayLabel(day),
              style: TextStyle(
                color: p.text3,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          Expanded(child: Divider(color: p.border)),
        ],
      ),
    );
  }
}
