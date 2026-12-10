import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../../../core/models/conversation.dart';
import '../../../core/models/user.dart';
import '../../../core/providers.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/states.dart';
import '../state/chat_list.dart';
import '../state/chat_session.dart';

final friendsProvider = FutureProvider.autoDispose<List<User>>((ref) async {
  final list = await ref
      .read(apiClientProvider)
      .get<List<dynamic>>('/v1/friends');
  return list.whereType<Map<String, dynamic>>().map(User.fromJson).toList();
});

final friendRequestsProvider = FutureProvider.autoDispose<List<User>>((
  ref,
) async {
  final r = await ref
      .read(apiClientProvider)
      .get<Map<String, dynamic>>('/v1/friends/requests');
  return (r['incoming'] as List? ?? const [])
      .whereType<Map<String, dynamic>>()
      .map(User.fromJson)
      .toList();
});

/// Opens a DM with [userId] (creating it if needed). Throws [ApiError]
/// `friends_only` when you aren't friends yet.
Future<String> openDm(WidgetRef ref, String userId) async {
  final c = await ref
      .read(apiClientProvider)
      .post<Map<String, dynamic>>(
        '/v1/conversations/dm',
        body: {'user_id': userId},
      );
  final conv = Conversation.fromJson(c);
  await ref.read(chatSessionProvider)?.store.upsertChat(conv);
  return conv.id;
}

Future<void> showNewChatSheet(
  BuildContext context,
  WidgetRef ref, {
  required void Function(String) onOpen,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) => FractionallySizedBox(
      heightFactor: 0.85,
      child: NewChatSheet(onOpen: onOpen),
    ),
  );
}

class NewChatSheet extends ConsumerStatefulWidget {
  const NewChatSheet({super.key, required this.onOpen});
  final void Function(String chatId) onOpen;

  @override
  ConsumerState<NewChatSheet> createState() => _NewChatSheetState();
}

class _NewChatSheetState extends ConsumerState<NewChatSheet> {
  final _q = TextEditingController();
  Timer? _debounce;
  List<User>? _results;
  bool _searching = false;
  Object? _searchError;
  final _busy = <String>{};
  final _requested = <String>{};

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    super.dispose();
  }

  void _onQuery(String v) {
    _debounce?.cancel();
    if (v.trim().length < 2) {
      setState(() => _results = null);
      return;
    }
    _debounce = Timer(
      const Duration(milliseconds: 250),
      () => _search(v.trim()),
    );
  }

  Future<void> _search(String q) async {
    setState(() {
      _searching = true;
      _searchError = null;
    });
    try {
      final r = await ref
          .read(apiClientProvider)
          .get<List<dynamic>>('/v1/users/search', query: {'q': q});
      if (!mounted) return;
      setState(
        () => _results = r
            .whereType<Map<String, dynamic>>()
            .map(User.fromJson)
            .toList(),
      );
    } on Object catch (e) {
      if (mounted) setState(() => _searchError = e);
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  Future<void> _message(User u) async {
    setState(() => _busy.add(u.id));
    try {
      final id = await openDm(ref, u.id);
      if (!mounted) return;
      Navigator.of(context).pop();
      widget.onOpen(id);
    } on Object catch (raw) {
      final e = ApiError.from(raw);
      if (!mounted) return;
      if (e.code == 'friends_only') {
        await _addFriend(u, explain: true);
      } else {
        showError(context, e);
      }
    } finally {
      if (mounted) setState(() => _busy.remove(u.id));
    }
  }

  Future<void> _addFriend(User u, {bool explain = false}) async {
    try {
      final r = await ref
          .read(apiClientProvider)
          .post<Map<String, dynamic>>('/v1/friends', body: {'user_id': u.id});
      if (!mounted) return;
      final status = r['status'];
      if (status == 'friends') {
        ref.invalidate(friendsProvider);
        ref.invalidate(friendRequestsProvider);
        await _message(u);
        return;
      }
      setState(() => _requested.add(u.id));
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            explain
                ? 'You can message @${u.username} once they accept your friend request. Request sent.'
                : 'Friend request sent to @${u.username}.',
          ),
        ),
      );
    } on Object catch (e) {
      if (mounted) showError(context, e);
    }
  }

  Future<void> _decline(User u) async {
    try {
      await ref
          .read(apiClientProvider)
          .post<dynamic>('/v1/friends/${u.id}/decline');
      ref.invalidate(friendRequestsProvider);
    } on Object catch (e) {
      if (mounted) showError(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final me = ref.watch(currentUserIdProvider);
    final friends = ref.watch(friendsProvider);
    final requests = ref.watch(friendRequestsProvider).value ?? const [];
    final searching = _results != null || _searching;

    Widget row(User u, {Widget? trailing}) => ListTile(
      leading: Avatar(name: displayName(u), url: u.avatarUrl),
      title: Text(displayName(u), maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text('@${u.username}', style: TextStyle(color: p.text3)),
      trailing: _busy.contains(u.id)
          ? const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : trailing,
      onTap: u.id == me ? null : () => _message(u),
    );

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.s4, 0, Space.s4, Space.s3),
            child: Text(
              'New message',
              style: Theme.of(context).textTheme.titleLarge,
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.s4),
            child: TextField(
              controller: _q,
              autofocus: true,
              onChanged: _onQuery,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search_rounded),
                hintText: 'Search by name or @username',
              ),
            ),
          ),
          const SizedBox(height: Space.s2),
          Expanded(
            child: searching
                ? (_searching && _results == null
                      ? const SkeletonList(count: 5)
                      : _searchError != null
                      ? ErrorRetry(
                          error: _searchError!,
                          onRetry: () => _search(_q.text.trim()),
                        )
                      : (_results ?? const []).isEmpty
                      ? const EmptyState(
                          icon: Icons.person_search_rounded,
                          title: 'No one found',
                          body: 'Check the spelling or try their @username.',
                        )
                      : ListView(
                          children: [
                            for (final u in _results!.where((u) => u.id != me))
                              row(
                                u,
                                trailing: _requested.contains(u.id)
                                    ? Text(
                                        'Requested',
                                        style: TextStyle(color: p.text3),
                                      )
                                    : IconButton(
                                        tooltip: 'Add friend',
                                        icon: const Icon(
                                          Icons.person_add_alt_1_rounded,
                                        ),
                                        onPressed: () => _addFriend(u),
                                      ),
                              ),
                          ],
                        ))
                : friends.when(
                    loading: () => const SkeletonList(count: 6),
                    error: (e, _) => ErrorRetry(
                      error: e,
                      onRetry: () => ref.invalidate(friendsProvider),
                    ),
                    data: (list) => ListView(
                      children: [
                        if (requests.isNotEmpty) ...[
                          _Header('Friend requests'),
                          for (final u in requests)
                            row(
                              u,
                              trailing: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    tooltip: 'Decline',
                                    icon: const Icon(Icons.close_rounded),
                                    onPressed: () => _decline(u),
                                  ),
                                  IconButton(
                                    tooltip: 'Accept',
                                    icon: Icon(
                                      Icons.check_rounded,
                                      color: p.success,
                                    ),
                                    onPressed: () => _addFriend(u),
                                  ),
                                ],
                              ),
                            ),
                        ],
                        _Header('Friends'),
                        if (list.isEmpty)
                          const Padding(
                            padding: EdgeInsets.all(Space.s4),
                            child: Text(
                              'No friends yet. Search for someone to send a friend request.',
                            ),
                          ),
                        for (final u in list) row(u),
                      ],
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(Space.s4, Space.s3, Space.s4, Space.s1),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: Theme.of(context).textTheme.labelLarge
            ?.copyWith(color: context.palette.text3),
      ),
    ),
  );
}
