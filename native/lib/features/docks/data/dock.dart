class DockChannel {
  const DockChannel({
    required this.id,
    required this.dockId,
    required this.name,
    this.topic,
    this.position = 0,
  });
  factory DockChannel.fromJson(Map<String, dynamic> j) => DockChannel(
    id: j['id'] as String,
    dockId: (j['dock_id'] as String?) ?? '',
    name: (j['name'] as String?) ?? 'channel',
    topic: j['topic'] as String?,
    position: (j['position'] as num?)?.toInt() ?? 0,
  );
  final String id;
  final String dockId;
  final String name;
  final String? topic;
  final int position;
  Map<String, dynamic> toJson() => {
    'id': id,
    'dock_id': dockId,
    'name': name,
    'topic': topic,
    'position': position,
  };
}

class Dock {
  const Dock({
    required this.id,
    required this.name,
    required this.handle,
    this.description,
    this.iconUrl,
    this.visibility = 'public',
    this.ownerId,
    this.memberCount = 0,
    this.myRole,
    this.channels = const [],
  });

  factory Dock.fromJson(Map<String, dynamic> j) => Dock(
    id: j['id'] as String,
    name: (j['name'] as String?) ?? '',
    handle: (j['handle'] as String?) ?? '',
    description: j['description'] as String?,
    iconUrl: j['icon_url'] as String?,
    visibility: (j['visibility'] as String?) ?? 'public',
    ownerId: j['owner_id'] as String?,
    memberCount: (j['member_count'] as num?)?.toInt() ?? 0,
    myRole: j['my_role'] as String?,
    channels:
        ((j['channels'] as List?) ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(DockChannel.fromJson)
            .toList()
          ..sort((a, b) => a.position.compareTo(b.position)),
  );

  final String id;
  final String name;
  final String handle;
  final String? description;
  final String? iconUrl;
  final String visibility;
  final String? ownerId;
  final int memberCount;
  final String? myRole;
  final List<DockChannel> channels;

  bool get isPublic => visibility == 'public';
  bool get canManage => myRole == 'owner' || myRole == 'admin';

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'handle': handle,
    'description': description,
    'icon_url': iconUrl,
    'visibility': visibility,
    'owner_id': ownerId,
    'member_count': memberCount,
    'my_role': myRole,
    'channels': channels.map((c) => c.toJson()).toList(),
  };
}
