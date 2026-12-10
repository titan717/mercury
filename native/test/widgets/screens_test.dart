import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mercury/app/theme/theme.dart';
import 'package:mercury/app/theme/tokens.dart';
import 'package:mercury/core/db/database.dart' hide User, Attachment;
import 'package:mercury/core/ui/states.dart';
import 'package:mercury/features/ai/state/ai_chats.dart';
import 'package:mercury/features/ai/ui/ai_page.dart';
import 'package:mercury/features/chats/state/chat_list.dart';
import 'package:mercury/features/chats/ui/chat_tile.dart';
import 'package:mercury/features/chats/ui/messages_page.dart';

class _FakeAi extends AiChatsController {
  _FakeAi(this.result);
  final Future<List<AiChat>> Function() result;
  @override
  Future<List<AiChat>> build() => result();
}

Widget _wrap(Widget child, {List<Override> overrides = const []}) =>
    ProviderScope(
      overrides: overrides,
      child: MaterialApp(
        theme: buildTheme(MercuryPalette.light, Brightness.light),
        home: Scaffold(body: child),
      ),
    );

ChatItem _item(String id, String title, {int unread = 0}) => ChatItem(
  chat: Chat(
    id: id,
    kind: 'dm',
    title: title,
    unread: unread,
    createdAt: DateTime(2026, 12, 1).millisecondsSinceEpoch,
    notifyMode: 'all',
    hidden: false,
    lastPreview: 'hello',
  ),
  title: title,
  members: const ['me', 'peer'],
);

void main() {
  testWidgets('messages page shows a skeleton before the first load', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(
        const MessagesPage(),
        overrides: [
          chatItemsProvider.overrideWithValue(const AsyncValue.data([])),
        ],
      ),
    );
    await tester.pump();
    expect(find.byType(SkeletonList), findsOneWidget);
  });

  testWidgets('messages page lists chats with unread semantics', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      _wrap(
        const MessagesPage(),
        overrides: [
          chatItemsProvider.overrideWithValue(
            AsyncValue.data([_item('a', 'Ada', unread: 3), _item('b', 'Bo')]),
          ),
        ],
      ),
    );
    await tester.pump();
    expect(find.byType(ChatTile), findsNWidgets(2));
    expect(find.bySemanticsLabel(RegExp('Ada, 3 unread')), findsOneWidget);
    handle.dispose();
  });

  testWidgets('chat tile stays usable at 2x text size', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: buildTheme(MercuryPalette.light, Brightness.light),
          home: MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(2)),
            child: Scaffold(
              body: ChatTile(item: _item('a', 'Ada Lovelace'), onTap: () {}),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(find.text('Ada Lovelace'), findsOneWidget);
  });

  testWidgets('AI list shows empty state with a new chat action', (
    tester,
  ) async {
    var created = 0;
    await tester.pumpWidget(
      _wrap(
        AiChatList(onOpen: (_) {}, onNew: () => created++),
        overrides: [
          aiChatsProvider.overrideWith(() => _FakeAi(() async => [])),
        ],
      ),
    );
    await tester.pump();
    expect(find.text('No AI chats yet'), findsOneWidget);
    await tester.tap(find.text('New chat'));
    expect(created, 1);
  });

  testWidgets('AI list shows error with retry', (tester) async {
    await tester.pumpWidget(
      _wrap(
        AiChatList(onOpen: (_) {}, onNew: () {}),
        overrides: [
          aiChatsProvider.overrideWith(
            () => _FakeAi(() async => throw StateError('disk')),
          ),
        ],
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(find.byType(ErrorRetry), findsOneWidget);
  });
}
