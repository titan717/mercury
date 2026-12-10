import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/db/database.dart' hide User;
import '../../../core/models/conversation.dart';
import '../../../core/models/message.dart';
import '../../../core/models/user.dart';
import 'message_codec.dart';

int _ms(DateTime d) => d.toUtc().millisecondsSinceEpoch;

/// All local reads/writes for chats and messages. The UI watches these
/// streams; network code only ever writes here.
class ChatStore {
  ChatStore(this.db, this.codec);
  final AppDatabase db;
  final MessageCodec codec;

  /* ---------- users ---------- */

  Future<void> upsertUsers(Iterable<User> users) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await db.batch((b) {
      for (final u in users) {
        b.insert(
          db.users,
          UsersCompanion.insert(
            id: u.id,
            username: u.username,
            displayName: Value(u.displayName),
            avatarUrl: Value(u.avatarUrl),
            json: jsonEncode(u.toJson()),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
      }
    });
  }

  Stream<Map<String, User>> watchUsers() => db
      .select(db.users)
      .watch()
      .map(
        (rows) => {
          for (final r in rows)
            r.id: User.fromJson(
              (jsonDecode(r.json) as Map).cast<String, dynamic>(),
            ),
        },
      );

  Future<User?> user(String id) async {
    final r = await (db.select(
      db.users,
    )..where((t) => t.id.equals(id))).getSingleOrNull();
    return r == null
        ? null
        : User.fromJson((jsonDecode(r.json) as Map).cast<String, dynamic>());
  }

  /* ---------- chats ---------- */

  /// Replaces the chat list with the server's view (removes chats we left).
  Future<void> replaceChats(
    List<Conversation> convs, {
    required bool includesChannels,
  }) async {
    final users = <String, User>{
      for (final c in convs)
        for (final m in c.members) m.id: m,
    };
    await upsertUsers(users.values);
    final previews = <String, MessageBody>{};
    for (final c in convs) {
      final lm = c.lastMessage;
      if (lm != null) previews[c.id] = await _bodyFor(lm);
    }
    await db.transaction(() async {
      final keep = convs.map((c) => c.id).toSet();
      final q = db.delete(db.chats)
        ..where((t) => t.id.isNotIn(keep) & t.kind.isNotIn(['ai']));
      if (!includesChannels) q.where((t) => t.kind.isNotIn(['channel']));
      await q.go();
      for (final c in convs) {
        await _upsertChat(c, previews[c.id]);
      }
    });
  }

  Future<void> upsertChat(Conversation c) async {
    await upsertUsers(c.members);
    final lm = c.lastMessage;
    final body = lm == null ? null : await _bodyFor(lm);
    await db.transaction(() => _upsertChat(c, body));
  }

  Future<void> _upsertChat(Conversation c, MessageBody? last) async {
    final existing = await (db.select(
      db.chats,
    )..where((t) => t.id.equals(c.id))).getSingleOrNull();
    final lm = c.lastMessage;
    await db
        .into(db.chats)
        .insert(
          ChatsCompanion.insert(
            id: c.id,
            kind: c.kind,
            title: Value(c.title),
            avatarUrl: Value(c.avatarUrl),
            dockId: Value(c.dockId),
            unread: Value(c.unreadCount),
            lastMessageId: Value(lm?.id ?? existing?.lastMessageId),
            lastPreview: Value(last?.preview ?? existing?.lastPreview),
            lastSenderId: Value(lm?.senderId ?? existing?.lastSenderId),
            lastAt: Value(lm == null ? existing?.lastAt : _ms(lm.createdAt)),
            createdAt: _ms(c.createdAt),
            notifyMode: Value(existing?.notifyMode ?? 'all'),
          ),
          mode: InsertMode.insertOrReplace,
        );
    await (db.delete(db.members)..where((t) => t.chatId.equals(c.id))).go();
    await db.batch((b) {
      b.insertAll(db.members, [
        for (final m in c.members)
          MembersCompanion.insert(chatId: c.id, userId: m.id),
      ], mode: InsertMode.insertOrIgnore);
    });
  }

  Future<void> removeChat(String id) => db.transaction(() async {
    await (db.delete(db.chats)..where((t) => t.id.equals(id))).go();
    await (db.delete(db.members)..where((t) => t.chatId.equals(id))).go();
    await (db.delete(db.messages)..where((t) => t.chatId.equals(id))).go();
  });

  Stream<List<Chat>> watchChats() =>
      (db.select(db.chats)
            ..where((t) => t.hidden.equals(false))
            ..orderBy([
              (t) => OrderingTerm(
                expression: coalesce([t.lastAt, t.createdAt]),
                mode: OrderingMode.desc,
              ),
            ]))
          .watch();

  Stream<Chat?> watchChat(String id) =>
      (db.select(db.chats)..where((t) => t.id.equals(id))).watchSingleOrNull();

  Future<Chat?> chat(String id) =>
      (db.select(db.chats)..where((t) => t.id.equals(id))).getSingleOrNull();

  Future<List<String>> memberIds(String chatId) async =>
      (await (db.select(
            db.members,
          )..where((t) => t.chatId.equals(chatId))).get())
          .map((m) => m.userId)
          .toList();

  Stream<List<String>> watchMemberIds(String chatId) =>
      (db.select(db.members)..where((t) => t.chatId.equals(chatId)))
          .watch()
          .map((r) => r.map((m) => m.userId).toList());

  Stream<Map<String, List<String>>> watchAllMembers() =>
      db.select(db.members).watch().map((rows) {
        final out = <String, List<String>>{};
        for (final r in rows) {
          (out[r.chatId] ??= []).add(r.userId);
        }
        return out;
      });

  Future<void> setUnread(String chatId, int n) => (db.update(
    db.chats,
  )..where((t) => t.id.equals(chatId))).write(ChatsCompanion(unread: Value(n)));

  Future<void> setNotifyMode(String chatId, String mode) =>
      (db.update(db.chats)..where((t) => t.id.equals(chatId))).write(
        ChatsCompanion(notifyMode: Value(mode)),
      );

  Stream<int> watchTotalUnread() {
    final sum = db.chats.unread.sum();
    final q = db.selectOnly(db.chats)
      ..addColumns([sum])
      ..where(db.chats.notifyMode.isNotIn(['mute']));
    return q.watchSingle().map((r) => r.read(sum) ?? 0);
  }

  /* ---------- messages ---------- */

  Future<MessageBody> _bodyFor(MessageView m) async {
    final cached = await (db.select(
      db.messages,
    )..where((t) => t.id.equals(m.id))).getSingleOrNull();
    if (cached?.body != null && cached!.ciphertext == m.ciphertext) {
      final b = MessageBody.fromCache(cached.body!);
      if (b.state == BodyState.ok) return b;
    }
    return codec.decode(m.ciphertext, m.senderId);
  }

  /// Merges server messages. A server copy replaces the local echo with the
  /// same client id, so a sent message never shows twice.
  Future<void> upsertMessages(
    List<MessageView> list, {
    bool bumpUnread = false,
    String? myId,
  }) async {
    if (list.isEmpty) return;
    final bodies = <String, MessageBody>{};
    for (final m in list) {
      bodies[m.id] = await _bodyFor(m);
    }
    await db.transaction(() async {
      for (final m in list) {
        final b = bodies[m.id]!;
        if (m.clientMsgId != null) {
          await (db.delete(
            db.messages,
          )..where((t) => t.id.equals('local:${m.clientMsgId}'))).go();
        }
        final existed = await (db.select(
          db.messages,
        )..where((t) => t.id.equals(m.id))).getSingleOrNull();
        await db
            .into(db.messages)
            .insert(
              MessagesCompanion.insert(
                id: m.id,
                chatId: m.conversationId,
                senderId: m.senderId,
                clientMsgId: Value(m.clientMsgId),
                ciphertext: m.ciphertext,
                createdAt: _ms(m.createdAt),
                editedAt: Value(m.editedAt == null ? null : _ms(m.editedAt!)),
                deleted: Value(m.deleted),
                pinned: Value(m.pinned),
                reactions: Value(MessageView.encodeReactions(m.reactions)),
                body: Value(b.toCache()),
                encrypted: Value(m.isEncrypted),
              ),
              mode: InsertMode.insertOrReplace,
            );
        final chat = await (db.select(
          db.chats,
        )..where((t) => t.id.equals(m.conversationId))).getSingleOrNull();
        if (chat != null &&
            (chat.lastAt == null || _ms(m.createdAt) >= chat.lastAt!)) {
          final isNew = existed == null && bumpUnread && m.senderId != myId;
          await (db.update(
            db.chats,
          )..where((t) => t.id.equals(m.conversationId))).write(
            ChatsCompanion(
              lastMessageId: Value(m.id),
              lastPreview: Value(m.deleted ? 'Message deleted' : b.preview),
              lastSenderId: Value(m.senderId),
              lastAt: Value(_ms(m.createdAt)),
              unread: isNew ? Value(chat.unread + 1) : const Value.absent(),
            ),
          );
        }
      }
    });
  }

  /// Local echo for an outgoing message (shown within a frame of tapping send).
  Future<void> insertEcho({
    required String clientMsgId,
    required String chatId,
    required String senderId,
    required MessageBody body,
    required DateTime at,
    required bool encrypted,
  }) async {
    await db.transaction(() async {
      await db
          .into(db.messages)
          .insert(
            MessagesCompanion.insert(
              id: 'local:$clientMsgId',
              chatId: chatId,
              senderId: senderId,
              clientMsgId: Value(clientMsgId),
              ciphertext: '',
              createdAt: _ms(at),
              body: Value(body.toCache()),
              encrypted: Value(encrypted),
              status: const Value('queued'),
            ),
            mode: InsertMode.insertOrReplace,
          );
      await (db.update(db.chats)..where((t) => t.id.equals(chatId))).write(
        ChatsCompanion(
          lastPreview: Value(body.preview),
          lastSenderId: Value(senderId),
          lastAt: Value(_ms(at)),
        ),
      );
    });
  }

  Future<void> setEchoStatus(String clientMsgId, String status) =>
      (db.update(db.messages)..where((t) => t.id.equals('local:$clientMsgId')))
          .write(MessagesCompanion(status: Value(status)));

  Future<void> deleteEcho(String clientMsgId) => (db.delete(
    db.messages,
  )..where((t) => t.id.equals('local:$clientMsgId'))).go();

  /// Newest [limit] messages of a chat, newest first (the list is reversed). Grows as the user scrolls up.
  Stream<List<Message>> watchMessages(String chatId, {int limit = 60}) {
    final q = db.select(db.messages)
      ..where((t) => t.chatId.equals(chatId))
      ..orderBy([
        (t) => OrderingTerm.desc(t.createdAt),
        (t) => OrderingTerm.desc(t.id),
      ])
      ..limit(limit);
    return q.watch();
  }

  Future<Message?> message(String id) =>
      (db.select(db.messages)..where((t) => t.id.equals(id))).getSingleOrNull();

  Future<int> messageCount(String chatId) async {
    final c = db.messages.id.count();
    final q = db.selectOnly(db.messages)
      ..addColumns([c])
      ..where(db.messages.chatId.equals(chatId));
    return (await q.getSingle()).read(c) ?? 0;
  }

  /// Oldest server message id we have (cursor for loading older pages).
  Future<String?> oldestServerId(String chatId) async {
    final r =
        await (db.select(db.messages)
              ..where(
                (t) => t.chatId.equals(chatId) & t.id.like('local:%').not(),
              )
              ..orderBy([(t) => OrderingTerm.asc(t.createdAt)])
              ..limit(1))
            .getSingleOrNull();
    return r?.id;
  }

  /// Newest server message time across all chats (cursor for `sync{since}`).
  Future<DateTime?> newestServerTime() async {
    final mx = db.messages.createdAt.max();
    final q = db.selectOnly(db.messages)
      ..addColumns([mx])
      ..where(db.messages.id.like('local:%').not());
    final v = (await q.getSingle()).read(mx);
    return v == null
        ? null
        : DateTime.fromMillisecondsSinceEpoch(v, isUtc: true);
  }

  /// Re-decodes messages that were locked (e.g. after the key was unlocked).
  Future<int> redecodeLocked() async {
    final rows = await (db.select(
      db.messages,
    )..where((t) => t.encrypted.equals(true))).get();
    var n = 0;
    for (final r in rows) {
      if (r.body != null &&
          MessageBody.fromCache(r.body!).state == BodyState.ok) {
        continue;
      }
      if (r.ciphertext.isEmpty) continue;
      final b = await codec.decode(r.ciphertext, r.senderId);
      if (b.state != BodyState.ok) continue;
      n++;
      await (db.update(db.messages)..where((t) => t.id.equals(r.id))).write(
        MessagesCompanion(body: Value(b.toCache())),
      );
      await (db.update(db.chats)..where((t) => t.lastMessageId.equals(r.id)))
          .write(ChatsCompanion(lastPreview: Value(b.preview)));
    }
    return n;
  }
}
