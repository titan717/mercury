import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/database.dart' hide User;
import '../../../core/models/user.dart';
import '../../auth/state/auth_controller.dart';
import '../../docks/data/dock.dart';
import '../../docks/state/docks_controller.dart';
import 'chat_session.dart';

enum ChatFilter { all, dms, docks }

/// A chat row ready to draw.
class ChatItem {
  ChatItem({
    required this.chat,
    required this.title,
    this.avatarUrl,
    this.peer,
    this.dock,
    required this.members,
  });
  final Chat chat;
  final String title;
  final String? avatarUrl;
  final User? peer; // the other person in a DM
  final Dock? dock;
  final List<String> members;

  bool get isDm => chat.kind == 'dm';
  bool get isChannel => chat.kind == 'channel';
  bool get isAi => chat.kind == 'ai';

  /// Only DMs and groups can be end-to-end encrypted (same as the web client).
  bool get canBeE2e => chat.kind == 'dm' || chat.kind == 'group';
}

final chatMembersMapProvider = StreamProvider<Map<String, List<String>>>((ref) {
  final s = ref.watch(chatSessionProvider);
  if (s == null) return Stream.value(const {});
  return s.store.watchAllMembers();
});

String displayName(User? u) {
  if (u == null) return 'Someone';
  final d = u.displayName?.trim();
  return d == null || d.isEmpty ? u.username : d;
}

ChatItem buildChatItem(
  Chat c,
  Map<String, User> users,
  List<String> members,
  String? me,
  Map<String, Dock> docks,
) {
  final dock = c.dockId == null ? null : docks[c.dockId];
  if (c.kind == 'dm') {
    final other = members.firstWhere((m) => m != me, orElse: () => me ?? '');
    final u = users[other];
    return ChatItem(
      chat: c,
      title: displayName(u),
      avatarUrl: u?.avatarUrl,
      peer: u,
      members: members,
    );
  }
  if (c.kind == 'channel') {
    final name = c.title ?? 'channel';
    return ChatItem(
      chat: c,
      title: dock == null ? '#$name' : '${dock.name} · #$name',
      avatarUrl: dock?.iconUrl,
      dock: dock,
      members: members,
    );
  }
  final title = (c.title?.trim().isNotEmpty ?? false)
      ? c.title!
      : members
            .where((m) => m != me)
            .map((m) => displayName(users[m]))
            .take(3)
            .join(', ');
  return ChatItem(
    chat: c,
    title: title.isEmpty ? 'Group' : title,
    avatarUrl: c.avatarUrl,
    members: members,
  );
}

final chatItemsProvider = Provider<AsyncValue<List<ChatItem>>>((ref) {
  final chats = ref.watch(chatListProvider);
  final users = ref.watch(usersProvider).value ?? const {};
  final members = ref.watch(chatMembersMapProvider).value ?? const {};
  final docks = {
    for (final d in ref.watch(docksProvider).value ?? const <Dock>[]) d.id: d,
  };
  final me = ref.watch(currentUserProvider)?.id;
  return chats.whenData(
    (list) => [
      for (final c in list)
        buildChatItem(c, users, members[c.id] ?? const [], me, docks),
    ],
  );
});

final chatItemProvider = Provider.family<ChatItem?, String>((ref, id) {
  final items = ref.watch(chatItemsProvider).value ?? const [];
  for (final i in items) {
    if (i.chat.id == id) return i;
  }
  return null;
});

/// Did the first chat-list fetch fail with nothing cached? Drives error-with-retry.
final chatListErrorProvider = NotifierProvider<ChatListError, Object?>(
  ChatListError.new,
);

class ChatListError extends Notifier<Object?> {
  @override
  Object? build() => null;
  void set(Object? e) => state = e;
}

final chatFilterProvider = NotifierProvider<ChatFilterState, ChatFilter>(
  ChatFilterState.new,
);

class ChatFilterState extends Notifier<ChatFilter> {
  @override
  ChatFilter build() => ChatFilter.all;
  void set(ChatFilter f) => state = f;
}

/// Which chats are end-to-end encrypted from this device: DMs/groups where
/// this device holds the key and every member has published one.
final e2eChatsProvider = FutureProvider<Map<String, bool>>((ref) async {
  final s = ref.watch(chatSessionProvider);
  final items = ref.watch(chatItemsProvider).value ?? const <ChatItem>[];
  ref.watch(e2eStateProvider);
  if (s == null || !s.e2ee.isReady) {
    return {for (final i in items) i.chat.id: false};
  }
  final ids = {for (final i in items.where((i) => i.canBeE2e)) ...i.members};
  try {
    await s.e2ee.fetchPeers(ids);
  } on Object {
    // offline: use what we know
  }
  return {
    for (final i in items)
      i.chat.id:
          i.canBeE2e &&
          i.members.isNotEmpty &&
          i.members.every((m) => s.e2ee.peer(m) != null),
  };
});

final currentUserIdProvider = Provider<String?>(
  (ref) => ref.watch(currentUserProvider)?.id,
);
