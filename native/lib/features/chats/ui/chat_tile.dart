import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/time_format.dart';
import '../state/chat_list.dart';

class ChatTile extends StatelessWidget {
  const ChatTile({
    super.key,
    required this.item,
    required this.onTap,
    this.selected = false,
    this.online,
    this.encrypted,
  });

  final ChatItem item;
  final VoidCallback onTap;
  final bool selected;
  final bool? online;

  /// null = unknown yet.
  final bool? encrypted;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final c = item.chat;
    final unread = c.notifyMode == 'mute' ? 0 : c.unread;
    final at = c.lastAt ?? c.createdAt;
    final t = Theme.of(context).textTheme;
    final muted = c.notifyMode == 'mute';
    return Semantics(
      button: true,
      selected: selected,
      label: '${item.title}${unread > 0 ? ', $unread unread' : ''}',
      child: Material(
        color: selected ? p.surface3 : Colors.transparent,
        borderRadius: BorderRadius.circular(Radii.md),
        child: InkWell(
          borderRadius: BorderRadius.circular(Radii.md),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: Space.s3,
              vertical: Space.s2 + 2,
            ),
            child: Row(
              children: [
                Avatar(
                  name: item.title,
                  url: item.avatarUrl,
                  size: 44,
                  online: online,
                  square: item.isChannel,
                ),
                const SizedBox(width: Space.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              item.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: t.titleSmall?.copyWith(
                                fontWeight: unread > 0
                                    ? FontWeight.w700
                                    : FontWeight.w600,
                                color: p.text,
                              ),
                            ),
                          ),
                          if (encrypted == true) ...[
                            const SizedBox(width: Space.s1),
                            Icon(
                              Icons.lock_rounded,
                              size: 13,
                              color: p.text3,
                              semanticLabel: 'End-to-end encrypted',
                            ),
                          ],
                          if (muted) ...[
                            const SizedBox(width: Space.s1),
                            Icon(
                              Icons.notifications_off_rounded,
                              size: 13,
                              color: p.text3,
                              semanticLabel: 'Muted',
                            ),
                          ],
                          const SizedBox(width: Space.s2),
                          Text(
                            shortTime(DateTime.fromMillisecondsSinceEpoch(at)),
                            style: t.bodySmall?.copyWith(
                              color: unread > 0 ? p.accent : p.text3,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              c.lastPreview?.isNotEmpty == true
                                  ? c.lastPreview!
                                  : 'No messages yet',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: t.bodySmall?.copyWith(
                                color: unread > 0 ? p.text : p.text2,
                              ),
                            ),
                          ),
                          if (unread > 0)
                            Container(
                              margin: const EdgeInsets.only(left: Space.s2),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              constraints: const BoxConstraints(minWidth: 20),
                              decoration: BoxDecoration(
                                color: p.accentSolid,
                                borderRadius: BorderRadius.circular(Radii.pill),
                              ),
                              child: Text(
                                unread > 99 ? '99+' : '$unread',
                                textAlign: TextAlign.center,
                                style: t.labelSmall?.copyWith(
                                  color: p.onAccent,
                                  fontWeight: FontWeight.w700,
                                ),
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
        ),
      ),
    );
  }
}
