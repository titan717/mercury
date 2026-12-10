import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models/user.dart';
import '../../core/providers.dart';
import '../../core/ui/states.dart';
import '../chats/state/chat_session.dart';
import 'profile_sheet.dart';

final _uuid = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  caseSensitive: false,
);

final _resolveProfileProvider = FutureProvider.autoDispose
    .family<String, String>((ref, v) async {
      if (_uuid.hasMatch(v)) return v;
      final j = await ref
          .read(apiClientProvider)
          .get<Map<String, dynamic>>(
            '/v1/users/${Uri.encodeComponent(v.replaceFirst('@', ''))}',
          );
      final u = User.fromJson(j);
      await ref.read(chatSessionProvider)?.store.upsertUsers([u]);
      return u.id;
    });

/// `/profile/:id` deep link; accepts a user id or a username.
class ProfileRoute extends ConsumerWidget {
  const ProfileRoute({super.key, required this.idOrUsername});
  final String idOrUsername;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final r = ref.watch(_resolveProfileProvider(idOrUsername));
    return r.when(
      loading: () =>
          Scaffold(appBar: AppBar(), body: const SkeletonList(count: 3)),
      error: (e, _) => Scaffold(
        appBar: AppBar(),
        body: ErrorRetry(
          error: e,
          onRetry: () => ref.invalidate(_resolveProfileProvider(idOrUsername)),
        ),
      ),
      data: (id) =>
          ProfileScreen(userId: id, onOpenChat: (c) => context.go('/chat/$c')),
    );
  }
}
