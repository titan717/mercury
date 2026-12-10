import 'dart:convert';

import '../../../core/models/message.dart';

/// Turns server ciphertext into a [MessageBody] and back.
/// Plain bodies are JSON; v1 E2EE envelopes go through [decryptE2e].
class MessageCodec {
  MessageCodec({this.decryptE2e});

  /// Returns the inner plaintext JSON for an e2e envelope, or null if this
  /// device can't open it. Set once the account's key is unlocked (M3).
  Future<Map<String, dynamic>?> Function(
    Map<String, dynamic> envelope,
    String senderId,
  )?
  decryptE2e;

  Future<MessageBody> decode(String ciphertext, String senderId) async {
    Map<String, dynamic> j;
    try {
      final v = jsonDecode(ciphertext);
      if (v is! Map) return MessageBody(text: ciphertext);
      j = v.cast<String, dynamic>();
    } on FormatException {
      // Very old or system messages may be bare text.
      return MessageBody(text: ciphertext);
    }
    if (j['kind'] == 'e2e') {
      final dec = decryptE2e;
      final mentions = ((j['mentions'] as List?) ?? const [])
          .whereType<String>()
          .toList();
      if (dec == null) {
        return MessageBody(
          state: BodyState.locked,
          replyTo: j['reply_to'] as String?,
          mentions: mentions,
        );
      }
      try {
        final inner = await dec(j, senderId);
        if (inner == null) {
          return MessageBody(
            state: BodyState.unreadable,
            replyTo: j['reply_to'] as String?,
            mentions: mentions,
          );
        }
        final b = MessageBody.fromPlain(inner);
        return MessageBody(
          text: b.text,
          attachments: b.attachments,
          replyTo: j['reply_to'] as String?,
          mentions: mentions,
          kind: b.kind,
        );
      } on Object {
        return MessageBody(
          state: BodyState.unreadable,
          replyTo: j['reply_to'] as String?,
          mentions: mentions,
        );
      }
    }
    return MessageBody.fromPlain(j);
  }

  /// Plain envelope (public docks, AI, and chats where E2EE isn't possible).
  static String encodePlain(MessageBody b) => jsonEncode({
    'text': b.text,
    'reply_to': b.replyTo,
    'attachments': b.attachments.map((a) => a.toJson()).toList(),
    if (b.mentions.isNotEmpty) 'mentions': b.mentions,
    'kind': 'text',
  });
}
