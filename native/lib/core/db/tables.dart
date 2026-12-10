import 'package:drift/drift.dart';

/// Profiles seen in chats (members, senders). `json` keeps the full server shape.
class Users extends Table {
  TextColumn get id => text()();
  TextColumn get username => text()();
  TextColumn get displayName => text().nullable()();
  TextColumn get avatarUrl => text().nullable()();
  TextColumn get json => text()();
  IntColumn get updatedAt => integer()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}

/// Conversations: DMs, groups and dock channels.
class Chats extends Table {
  TextColumn get id => text()();
  TextColumn get kind => text()(); // dm | group | channel | ai
  TextColumn get title => text().nullable()();
  TextColumn get avatarUrl => text().nullable()();
  TextColumn get dockId => text().nullable()();
  IntColumn get unread => integer().withDefault(const Constant(0))();
  TextColumn get lastMessageId => text().nullable()();
  TextColumn get lastPreview => text().nullable()();
  TextColumn get lastSenderId => text().nullable()();
  IntColumn get lastAt => integer().nullable()(); // ms since epoch
  IntColumn get createdAt => integer()();
  TextColumn get notifyMode => text().withDefault(const Constant('all'))();
  BoolColumn get hidden => boolean().withDefault(const Constant(false))();

  @override
  Set<Column<Object>> get primaryKey => {id};
}

class Members extends Table {
  TextColumn get chatId => text()();
  TextColumn get userId => text()();

  @override
  Set<Column<Object>> get primaryKey => {chatId, userId};
}

/// Server messages, plus local echoes (`status` != sent) keyed by client id
/// until the server ack replaces them.
@TableIndex(name: 'messages_chat_time', columns: {#chatId, #createdAt})
@TableIndex(name: 'messages_client', columns: {#clientMsgId})
class Messages extends Table {
  TextColumn get id => text()(); // server id, or `local:<clientMsgId>`
  TextColumn get chatId => text()();
  TextColumn get senderId => text()();
  TextColumn get clientMsgId => text().nullable()();
  TextColumn get ciphertext => text()();
  IntColumn get createdAt => integer()();
  IntColumn get editedAt => integer().nullable()();
  BoolColumn get deleted => boolean().withDefault(const Constant(false))();
  BoolColumn get pinned => boolean().withDefault(const Constant(false))();
  TextColumn get reactions => text().withDefault(const Constant('[]'))();

  /// Decoded body cache (text, attachments, reply). Filled on first decode.
  TextColumn get body => text().nullable()();
  BoolColumn get encrypted => boolean().withDefault(const Constant(false))();

  /// sent | sending | queued | failed
  TextColumn get status => text().withDefault(const Constant('sent'))();

  @override
  Set<Column<Object>> get primaryKey => {id};
}

/// Messages waiting to reach the server. Survives restarts; never dropped.
class Outbox extends Table {
  TextColumn get clientMsgId => text()();
  TextColumn get chatId => text()();

  /// Plain body JSON `{text, attachments, reply_to, mentions, local_files}`.
  /// Encrypted (when the chat is E2EE) just before each send attempt.
  TextColumn get payload => text()();
  IntColumn get createdAt => integer()();
  TextColumn get status => text().withDefault(const Constant('queued'))();
  IntColumn get attempts => integer().withDefault(const Constant(0))();
  IntColumn get nextAttemptAt => integer().withDefault(const Constant(0))();
  TextColumn get error => text().nullable()();

  @override
  Set<Column<Object>> get primaryKey => {clientMsgId};
}

/// Uploaded or pending attachments.
class Attachments extends Table {
  TextColumn get id => text()(); // server id or `local:<uuid>`
  TextColumn get url => text().nullable()();
  TextColumn get localPath => text().nullable()();
  TextColumn get mime => text()();
  IntColumn get size => integer()();
  IntColumn get width => integer().nullable()();
  IntColumn get height => integer().nullable()();
  TextColumn get name => text().nullable()();
  IntColumn get createdAt => integer()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}

/// Small key-value store (sync cursors, cached config).
class Kv extends Table {
  TextColumn get key => text()();
  TextColumn get value => text()();

  @override
  Set<Column<Object>> get primaryKey => {key};
}
