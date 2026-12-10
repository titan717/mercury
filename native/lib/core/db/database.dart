import 'package:drift/drift.dart';
import 'package:drift_flutter/drift_flutter.dart';

import 'tables.dart';

export 'tables.dart';

part 'database.g.dart';

@DriftDatabase(
  tables: [Users, Chats, Members, Messages, Outbox, Attachments, Kv],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase([QueryExecutor? e]) : super(e ?? _open());

  /// One database per signed-in account keeps accounts apart.
  AppDatabase.forUser(String userId) : super(_open('mercury_$userId'));

  static QueryExecutor _open([String name = 'mercury']) => driftDatabase(
    name: name,
    native: const DriftNativeOptions(shareAcrossIsolates: false),
  );

  @override
  int get schemaVersion => 1;

  @override
  MigrationStrategy get migration => MigrationStrategy(
    onCreate: (m) => m.createAll(),
    beforeOpen: (details) async {
      await customStatement('PRAGMA journal_mode=WAL');
      await customStatement('PRAGMA synchronous=NORMAL');
      // Anything mid-send when the app died goes back to the queue.
      await customStatement(
        "UPDATE outbox SET status = 'queued' WHERE status = 'sending'",
      );
      await customStatement(
        "UPDATE messages SET status = 'queued' WHERE status = 'sending'",
      );
    },
  );

  Future<String?> getKv(String key) async => (await (select(
    kv,
  )..where((t) => t.key.equals(key))).getSingleOrNull())?.value;

  Future<void> setKv(String key, String value) =>
      into(kv)
          .insertOnConflictUpdate(KvCompanion.insert(key: key, value: value));
}
