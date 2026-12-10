import 'dart:convert';

class Reaction {
  const Reaction(this.emoji, this.userIds);
  factory Reaction.fromJson(Map<String, dynamic> j) => Reaction(
    j['emoji'] as String,
    ((j['user_ids'] as List?) ?? const []).cast<String>(),
  );
  final String emoji;
  final List<String> userIds;
  Map<String, dynamic> toJson() => {'emoji': emoji, 'user_ids': userIds};
}

/// Mirrors `MessageView` from api.secrets.
class MessageView {
  const MessageView({
    required this.id,
    required this.conversationId,
    required this.senderId,
    required this.ciphertext,
    required this.createdAt,
    this.deviceId,
    this.nonce,
    this.clientMsgId,
    this.reactions = const [],
    this.editedAt,
    this.deleted = false,
    this.pinned = false,
  });

  factory MessageView.fromJson(Map<String, dynamic> j) => MessageView(
    id: j['id'] as String,
    conversationId: j['conversation_id'] as String,
    senderId: j['sender_id'] as String,
    deviceId: j['device_id'] as String?,
    ciphertext: (j['ciphertext'] as String?) ?? '',
    nonce: j['nonce'] as String?,
    createdAt:
        DateTime.tryParse((j['created_at'] as String?) ?? '')?.toUtc() ??
        DateTime.now().toUtc(),
    clientMsgId: j['client_msg_id'] as String?,
    reactions: ((j['reactions'] as List?) ?? const [])
        .whereType<Map<dynamic, dynamic>>()
        .map((r) => Reaction.fromJson(r.cast<String, dynamic>()))
        .toList(),
    editedAt: DateTime.tryParse((j['edited_at'] as String?) ?? ''),
    deleted: j['deleted'] == true,
    pinned: j['pinned'] == true,
  );

  final String id;
  final String conversationId;
  final String senderId;
  final String? deviceId;
  final String ciphertext;
  final String? nonce;
  final DateTime createdAt;
  final String? clientMsgId;
  final List<Reaction> reactions;
  final DateTime? editedAt;
  final bool deleted;
  final bool pinned;

  bool get isEncrypted => ciphertext.startsWith('{"kind":"e2e"');

  static String encodeReactions(List<Reaction> r) =>
      jsonEncode(r.map((e) => e.toJson()).toList());
  static List<Reaction> decodeReactions(String s) {
    try {
      return (jsonDecode(s) as List)
          .whereType<Map<dynamic, dynamic>>()
          .map((r) => Reaction.fromJson(r.cast<String, dynamic>()))
          .toList();
    } on Object {
      return const [];
    }
  }
}

class Attachment {
  const Attachment({
    required this.id,
    required this.url,
    required this.mime,
    required this.size,
    this.width,
    this.height,
    this.name,
  });

  factory Attachment.fromJson(Map<String, dynamic> j) => Attachment(
    id: (j['id'] as String?) ?? '',
    url: (j['url'] as String?) ?? '',
    mime: (j['mime'] as String?) ?? 'application/octet-stream',
    size: (j['size'] as num?)?.toInt() ?? 0,
    width: (j['width'] as num?)?.toInt(),
    height: (j['height'] as num?)?.toInt(),
    name: j['name'] as String?,
  );

  final String id;
  final String url;
  final String mime;
  final int size;
  final int? width;
  final int? height;
  final String? name;

  bool get isImage => mime.startsWith('image/');

  Map<String, dynamic> toJson() => {
    'id': id,
    'url': url,
    'mime': mime,
    'size': size,
    'width': ?width,
    'height': ?height,
    'name': ?name,
  };
}

/// The decoded message body (plain, or decrypted v1 envelope).
class MessageBody {
  const MessageBody({
    this.text = '',
    this.attachments = const [],
    this.replyTo,
    this.mentions = const [],
    this.kind = 'text',
    this.state = BodyState.ok,
  });

  /// Parses a plain body JSON (`{text, attachments, reply_to, kind}`).
  factory MessageBody.fromPlain(Map<String, dynamic> j) => MessageBody(
    text: (j['text'] as String?) ?? '',
    attachments: ((j['attachments'] as List?) ?? const [])
        .whereType<Map<dynamic, dynamic>>()
        .map((a) => Attachment.fromJson(a.cast<String, dynamic>()))
        .toList(),
    replyTo: j['reply_to'] as String?,
    mentions: ((j['mentions'] as List?) ?? const [])
        .whereType<String>()
        .toList(),
    kind: (j['kind'] as String?) ?? 'text',
  );

  factory MessageBody.fromCache(String s) {
    try {
      final j = (jsonDecode(s) as Map).cast<String, dynamic>();
      final b = MessageBody.fromPlain(j);
      final st =
          BodyState.values.where((e) => e.name == j['_state']).firstOrNull ??
          BodyState.ok;
      return MessageBody(
        text: b.text,
        attachments: b.attachments,
        replyTo: b.replyTo,
        mentions: b.mentions,
        kind: b.kind,
        state: st,
      );
    } on Object {
      return const MessageBody(state: BodyState.unreadable);
    }
  }

  final String text;
  final List<Attachment> attachments;
  final String? replyTo;
  final List<String> mentions;
  final String kind;
  final BodyState state;

  String toCache() => jsonEncode({
    'text': text,
    'attachments': attachments.map((a) => a.toJson()).toList(),
    'reply_to': replyTo,
    'mentions': mentions,
    'kind': kind,
    '_state': state.name,
  });

  String get preview {
    if (state == BodyState.locked) return 'Encrypted message';
    if (state == BodyState.unreadable) return 'Message can’t be shown';
    if (text.trim().isNotEmpty) {
      return text.trim().replaceAll(RegExp(r'\s+'), ' ');
    }
    if (attachments.isNotEmpty) {
      return attachments.length == 1 ? 'Photo' : '${attachments.length} photos';
    }
    return '';
  }
}

enum BodyState {
  ok,

  /// E2EE and we don't have the key (yet).
  locked,

  /// Corrupt or not addressed to this device.
  unreadable,
}
