import 'message.dart';
import 'user.dart';

class Conversation {
  const Conversation({
    required this.id,
    required this.kind,
    this.title,
    this.avatarUrl,
    this.dockId,
    this.members = const [],
    this.lastMessage,
    this.unreadCount = 0,
    required this.createdAt,
  });

  factory Conversation.fromJson(Map<String, dynamic> j) => Conversation(
    id: j['id'] as String,
    kind: (j['kind'] as String?) ?? 'dm',
    title: j['title'] as String?,
    avatarUrl: j['avatar_url'] as String?,
    dockId: j['dock_id'] as String?,
    members: ((j['members'] as List?) ?? const [])
        .whereType<Map<dynamic, dynamic>>()
        .map((m) => User.fromJson(m.cast<String, dynamic>()))
        .toList(),
    lastMessage: j['last_message'] is Map
        ? MessageView.fromJson(
            (j['last_message'] as Map).cast<String, dynamic>(),
          )
        : null,
    unreadCount: (j['unread_count'] as num?)?.toInt() ?? 0,
    createdAt:
        DateTime.tryParse((j['created_at'] as String?) ?? '') ?? DateTime.now(),
  );

  final String id;
  final String kind; // dm | group | channel
  final String? title;
  final String? avatarUrl;
  final String? dockId;
  final List<User> members;
  final MessageView? lastMessage;
  final int unreadCount;
  final DateTime createdAt;
}
