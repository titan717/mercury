import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme/tokens.dart';
import '../../core/models/user.dart';
import '../../core/providers.dart';
import '../../core/ui/avatar.dart';
import '../../core/ui/states.dart';
import '../chats/state/chat_list.dart';
import '../chats/state/chat_session.dart';
import '../chats/ui/new_chat_sheet.dart';
import '../safety/report_dialog.dart';

/// Fresh profile by id: starts from the local cache and refreshes from the
/// server (`GET /v1/users/:username`).
final profileProvider = FutureProvider.autoDispose.family<User?, String>((
  ref,
  id,
) async {
  final s = ref.read(chatSessionProvider);
  final cached = ref.read(usersProvider).value?[id] ?? await s?.store.user(id);
  if (cached == null) return null;
  try {
    final j = await ref
        .read(apiClientProvider)
        .get<Map<String, dynamic>>(
          '/v1/users/${Uri.encodeComponent(cached.username)}',
        );
    final u = User.fromJson(j);
    await s?.store.upsertUsers([u]);
    return u;
  } on Object {
    return cached;
  }
});

Future<void> showProfileSheet(
  BuildContext context,
  String userId, {
  void Function(String chatId)? onOpenChat,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    constraints: const BoxConstraints(maxWidth: 560),
    builder: (_) => ProfileView(userId: userId, onOpenChat: onOpenChat),
  );
}

class ProfileView extends ConsumerWidget {
  const ProfileView({super.key, required this.userId, this.onOpenChat});
  final String userId;
  final void Function(String chatId)? onOpenChat;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final me = ref.watch(currentUserIdProvider);
    final online = ref.watch(presenceProvider).value?[userId];
    final async = ref.watch(profileProvider(userId));
    final friends = ref.watch(friendsProvider).value;
    final blocked = ref.watch(blockedUsersProvider).value ?? const <String>{};

    return SafeArea(
      child: async.when(
        loading: () =>
            const SizedBox(height: 260, child: SkeletonList(count: 3)),
        error: (e, _) => SizedBox(
          height: 260,
          child: ErrorRetry(
            error: e,
            onRetry: () => ref.invalidate(profileProvider(userId)),
          ),
        ),
        data: (u) {
          if (u == null) {
            return const SizedBox(
              height: 220,
              child: EmptyState(
                icon: Icons.person_off_rounded,
                title: 'Profile unavailable',
                body: 'This person could not be found.',
              ),
            );
          }
          final name = displayName(u);
          final isMe = u.id == me;
          final isFriend = friends?.any((f) => f.id == u.id) ?? false;
          final isBlocked = blocked.contains(u.id);
          return SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(Space.s6, 0, Space.s6, Space.s6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Avatar(
                      name: name,
                      url: u.avatarUrl,
                      size: 72,
                      online: online,
                    ),
                    const SizedBox(width: Space.s4),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  name,
                                  style: Theme.of(context).textTheme.titleLarge,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (u.official) ...[
                                const SizedBox(width: Space.s1),
                                Icon(
                                  Icons.verified_rounded,
                                  size: 18,
                                  color: p.accent,
                                  semanticLabel: 'Official',
                                ),
                              ],
                            ],
                          ),
                          GestureDetector(
                            onLongPress: () => Clipboard.setData(
                              ClipboardData(text: '@${u.username}'),
                            ),
                            child: Text(
                              '@${u.username}',
                              style: TextStyle(color: p.text3),
                            ),
                          ),
                          if (online != null)
                            Text(
                              online ? 'Online' : 'Offline',
                              style: TextStyle(
                                color: online ? p.online : p.text3,
                                fontSize: 12,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
                if ((u.status ?? '').trim().isNotEmpty) ...[
                  const SizedBox(height: Space.s4),
                  Text(u.status!.trim(), style: TextStyle(color: p.text2)),
                ],
                if ((u.about ?? '').trim().isNotEmpty) ...[
                  const SizedBox(height: Space.s4),
                  Text(
                    'About',
                    style: Theme.of(context).textTheme.labelLarge
                        ?.copyWith(color: p.text3),
                  ),
                  const SizedBox(height: Space.s1),
                  SelectableText(u.about!.trim()),
                ],
                if (!isMe) ...[
                  const SizedBox(height: Space.s6),
                  Wrap(
                    spacing: Space.s2,
                    runSpacing: Space.s2,
                    children: [
                      if (!isBlocked)
                        FilledButton.icon(
                          icon: const Icon(Icons.chat_bubble_rounded, size: 18),
                          label: const Text('Message'),
                          onPressed: () async {
                            try {
                              final id = await openDm(ref, u.id);
                              if (!context.mounted) return;
                              Navigator.of(context).pop();
                              onOpenChat?.call(id);
                            } on Object catch (e) {
                              if (context.mounted) showError(context, e);
                            }
                          },
                        ),
                      if (!isFriend && !isBlocked)
                        OutlinedButton.icon(
                          icon: const Icon(
                            Icons.person_add_alt_1_rounded,
                            size: 18,
                          ),
                          label: const Text('Add friend'),
                          onPressed: () async {
                            try {
                              final r = await ref
                                  .read(apiClientProvider)
                                  .post<Map<String, dynamic>>(
                                    '/v1/friends',
                                    body: {'user_id': u.id},
                                  );
                              ref.invalidate(friendsProvider);
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text(
                                      r['status'] == 'friends'
                                          ? 'You are now friends.'
                                          : 'Friend request sent.',
                                    ),
                                  ),
                                );
                              }
                            } on Object catch (e) {
                              if (context.mounted) showError(context, e);
                            }
                          },
                        ),
                      OutlinedButton.icon(
                        icon: Icon(
                          isBlocked
                              ? Icons.lock_open_rounded
                              : Icons.block_rounded,
                          size: 18,
                        ),
                        label: Text(isBlocked ? 'Unblock' : 'Block'),
                        onPressed: () => confirmBlock(
                          context,
                          ref,
                          userId: u.id,
                          name: name,
                          unblock: isBlocked,
                        ),
                      ),
                      TextButton.icon(
                        icon: Icon(
                          Icons.flag_outlined,
                          size: 18,
                          color: p.danger,
                        ),
                        label: Text(
                          'Report',
                          style: TextStyle(color: p.danger),
                        ),
                        onPressed: () => showReportDialog(
                          context,
                          ref,
                          kind: 'user',
                          id: u.id,
                          label: name,
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

/// Full-screen profile for the `/profile/:id` deep link.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, required this.userId, this.onOpenChat});
  final String userId;
  final void Function(String chatId)? onOpenChat;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Profile')),
    body: ProfileView(userId: userId, onOpenChat: onOpenChat),
  );
}
