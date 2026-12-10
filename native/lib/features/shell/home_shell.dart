import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme/tokens.dart';
import '../../core/ui/brand.dart';
import '../../core/ui/states.dart';
import '../ai/ui/ai_page.dart';
import '../chats/state/chat_list.dart';
import '../chats/state/chat_session.dart';
import '../chats/ui/chat_page.dart';
import '../chats/ui/messages_page.dart';
import '../docks/ui/docks_page.dart';
import '../settings/ui/settings_page.dart';
import 'quick_switcher.dart';

enum HomeTab { messages, docks, ai, settings }

/// The signed-in app. One widget for every top-level location so the
/// three-pane desktop layout and the phone stack share the same state.
///
/// Locations: `/home`, `/chat/:id`, `/docks`, `/dock/:id`, `/ai`, `/ai/:id`,
/// `/settings`.
class HomeShell extends ConsumerWidget {
  const HomeShell({
    super.key,
    this.tab = HomeTab.messages,
    this.chatId,
    this.dockId,
  });

  final HomeTab tab;
  final String? chatId;
  final String? dockId;

  static String pathFor(HomeTab t) => switch (t) {
    HomeTab.messages => '/home',
    HomeTab.docks => '/docks',
    HomeTab.ai => '/ai',
    HomeTab.settings => '/settings',
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(chatSessionProvider);
    if (session == null) return const BrandSplash();
    final wide = MediaQuery.sizeOf(context).width >= Layout.wide;
    final chatItem = chatId == null
        ? null
        : ref.watch(chatItemProvider(chatId!));
    // A channel belongs to the Docks tab; show its dock beside it.
    final effectiveDock =
        dockId ?? (chatItem?.isChannel ?? false ? chatItem?.chat.dockId : null);
    final effectiveTab = chatItem != null && chatItem.isChannel
        ? HomeTab.docks
        : chatItem != null && chatItem.isAi
        ? HomeTab.ai
        : tab;

    void openChat(String id) => context.go('/chat/$id');
    void openDock(String id) => context.go('/dock/$id');
    void goTab(HomeTab t) => context.go(pathFor(t));

    Widget listPane() => switch (effectiveTab) {
      HomeTab.messages => MessagesPage(selectedId: chatId, onOpen: openChat),
      HomeTab.docks =>
        effectiveDock != null
            ? DockPage(
                dockId: effectiveDock,
                selectedChatId: chatId,
                onOpenChat: openChat,
                onBack: () => context.go('/docks'),
              )
            : DocksPage(onOpenDock: openDock),
      HomeTab.ai => AiPage(chatId: chatId),
      HomeTab.settings => const SettingsPage(),
    };

    Widget? chatPane({required bool withBack}) =>
        chatId == null || (chatItem?.isAi ?? false) || tab == HomeTab.ai
        ? null
        : ChatPage(
            chatId: chatId!,
            onOpenChat: openChat,
            onOpenDock: openDock,
            onBack: withBack
                ? () => context.go(
                    effectiveDock != null && (chatItem?.isChannel ?? false)
                        ? '/dock/$effectiveDock'
                        : pathFor(effectiveTab),
                  )
                : null,
          );

    if (wide) {
      final main = chatPane(withBack: false);
      return _withShortcuts(
        context,
        Scaffold(
          body: Row(
            children: [
              _Rail(tab: effectiveTab, onTab: goTab),
              if (effectiveTab == HomeTab.settings ||
                  effectiveTab == HomeTab.ai)
                Expanded(child: listPane())
              else ...[
                SizedBox(width: Layout.list, child: listPane()),
                VerticalDivider(width: 1, color: context.palette.border),
                Expanded(
                  child:
                      main ??
                      const EmptyState(
                        icon: Icons.forum_outlined,
                        title: 'Pick a conversation',
                        body: 'Choose a chat on the left, or start a new one.',
                      ),
                ),
              ],
            ],
          ),
        ),
      );
    }

    // Phone: an AI chat takes the whole screen too.
    if (effectiveTab == HomeTab.ai && chatId != null) {
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) context.go('/ai');
        },
        child: AiPage(chatId: chatId, onBack: () => context.go('/ai')),
      );
    }

    // Phone: a chat takes the whole screen; back returns to its list.
    final chat = chatPane(withBack: true);
    if (chat != null) {
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) {
            context.go(
              effectiveDock != null && (chatItem?.isChannel ?? false)
                  ? '/dock/$effectiveDock'
                  : pathFor(effectiveTab),
            );
          }
        },
        child: chat,
      );
    }
    return PopScope(
      canPop: effectiveTab == HomeTab.messages && effectiveDock == null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) context.go(effectiveDock != null ? '/docks' : '/home');
      },
      child: Scaffold(
        body: listPane(),
        bottomNavigationBar: _BottomNav(tab: effectiveTab, onTab: goTab),
      ),
    );
  }
}

/// Ctrl+K (Windows) / Cmd+K (macOS) opens the quick switcher.
Widget _withShortcuts(BuildContext context, Widget child) => CallbackShortcuts(
  bindings: {
    const SingleActivator(LogicalKeyboardKey.keyK, control: true): () =>
        showQuickSwitcher(context),
    const SingleActivator(LogicalKeyboardKey.keyK, meta: true): () =>
        showQuickSwitcher(context),
  },
  child: Focus(autofocus: true, child: child),
);

class _BottomNav extends ConsumerWidget {
  const _BottomNav({required this.tab, required this.onTab});
  final HomeTab tab;
  final void Function(HomeTab) onTab;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(totalUnreadProvider).value ?? 0;
    return NavigationBar(
      height: Layout.bottomNav,
      selectedIndex: tab.index,
      onDestinationSelected: (i) => onTab(HomeTab.values[i]),
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      destinations: [
        NavigationDestination(
          icon: Badge(
            isLabelVisible: unread > 0,
            label: Text(unread > 99 ? '99+' : '$unread'),
            child: const Icon(Icons.chat_bubble_outline_rounded),
          ),
          selectedIcon: Badge(
            isLabelVisible: unread > 0,
            label: Text(unread > 99 ? '99+' : '$unread'),
            child: const Icon(Icons.chat_bubble_rounded),
          ),
          label: 'Messages',
        ),
        const NavigationDestination(
          icon: Icon(Icons.groups_2_outlined),
          selectedIcon: Icon(Icons.groups_2_rounded),
          label: 'Docks',
        ),
        const NavigationDestination(
          icon: Icon(Icons.auto_awesome_outlined),
          selectedIcon: Icon(Icons.auto_awesome),
          label: 'AI',
        ),
        const NavigationDestination(
          icon: Icon(Icons.settings_outlined),
          selectedIcon: Icon(Icons.settings_rounded),
          label: 'Settings',
        ),
      ],
    );
  }
}

class _Rail extends ConsumerWidget {
  const _Rail({required this.tab, required this.onTab});
  final HomeTab tab;
  final void Function(HomeTab) onTab;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final unread = ref.watch(totalUnreadProvider).value ?? 0;
    return Container(
      width: Layout.rail,
      decoration: BoxDecoration(
        color: p.surface1,
        border: Border(right: BorderSide(color: p.border)),
      ),
      child: SafeArea(
        child: NavigationRail(
          backgroundColor: Colors.transparent,
          selectedIndex: tab.index,
          onDestinationSelected: (i) => onTab(HomeTab.values[i]),
          labelType: NavigationRailLabelType.all,
          leading: const Padding(
            padding: EdgeInsets.symmetric(vertical: Space.s3),
            child: BrandMark(size: 36),
          ),
          destinations: [
            NavigationRailDestination(
              icon: Badge(
                isLabelVisible: unread > 0,
                label: Text(unread > 99 ? '99+' : '$unread'),
                child: const Icon(Icons.chat_bubble_outline_rounded),
              ),
              selectedIcon: const Icon(Icons.chat_bubble_rounded),
              label: const Text('Messages'),
            ),
            const NavigationRailDestination(
              icon: Icon(Icons.groups_2_outlined),
              selectedIcon: Icon(Icons.groups_2_rounded),
              label: Text('Docks'),
            ),
            const NavigationRailDestination(
              icon: Icon(Icons.auto_awesome_outlined),
              selectedIcon: Icon(Icons.auto_awesome),
              label: Text('AI'),
            ),
            const NavigationRailDestination(
              icon: Icon(Icons.settings_outlined),
              selectedIcon: Icon(Icons.settings_rounded),
              label: Text('Settings'),
            ),
          ],
        ),
      ),
    );
  }
}
