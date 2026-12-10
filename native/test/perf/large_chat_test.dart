import 'package:drift/native.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/core/db/database.dart';
import 'package:mercury/core/models/message.dart';
import 'package:mercury/features/chats/data/chat_store.dart';
import 'package:mercury/features/chats/data/message_codec.dart';

/// 10,000 local messages: the chat window query must stay windowed and fast,
/// and a lazily built list must only build what is on screen.
void main() {
  test('10,000 messages: windowed reads stay fast', () async {
    final db = AppDatabase(NativeDatabase.memory());
    final store = ChatStore(db, MessageCodec());
    await db
        .into(db.chats)
        .insert(ChatsCompanion.insert(id: 'big', kind: 'dm', createdAt: 0));
    final t0 = DateTime.utc(2026, 1, 1);
    final all = List.generate(
      10000,
      (i) => MessageView(
        id: 'm$i',
        conversationId: 'big',
        senderId: i.isEven ? 'me' : 'peer',
        ciphertext: MessageCodec.encodePlain(MessageBody(text: 'message $i')),
        createdAt: t0.add(Duration(seconds: i)),
        clientMsgId: 'c$i',
      ),
    );
    for (var i = 0; i < all.length; i += 500) {
      await store.upsertMessages(all.sublist(i, i + 500));
    }
    expect(await store.messageCount('big'), 10000);

    final sw = Stopwatch()..start();
    final page = await store.watchMessages('big').first;
    final first = sw.elapsedMilliseconds;
    expect(page.length, 60);
    expect(page.first.id, 'm9999', reason: 'newest message first');

    sw.reset();
    final grown = await store.watchMessages('big', limit: 600).first;
    expect(grown.length, 600);
    expect(grown.last.id, 'm9400');
    // Generous bounds so slow CI machines pass; real devices are far faster.
    expect(first, lessThan(1500));
    expect(sw.elapsedMilliseconds, lessThan(1500));

    // Re-merging an already-synced page must not duplicate anything.
    await store.upsertMessages(all.sublist(9900));
    expect(await store.messageCount('big'), 10000);
    await db.close();
  });

  testWidgets('lazy list builds only visible rows of 10,000', (tester) async {
    var built = 0;
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: ListView.builder(
          reverse: true,
          itemCount: 10000,
          itemExtent: 48,
          itemBuilder: (_, i) {
            built++;
            return Text('row $i');
          },
        ),
      ),
    );
    expect(built, lessThan(60));
    await tester.fling(find.byType(ListView), const Offset(0, 3000), 3000);
    await tester.pumpAndSettle();
    expect(built, lessThan(400));
  });
}
