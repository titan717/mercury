import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';
import '../../chats/state/chat_session.dart';
import '../data/dock.dart';

/// My docks. Shows the cached list instantly, then refreshes from the server.
final docksProvider = AsyncNotifierProvider<DocksController, List<Dock>>(
  DocksController.new,
);

class DocksController extends AsyncNotifier<List<Dock>> {
  @override
  Future<List<Dock>> build() async {
    final s = ref.watch(chatSessionProvider);
    if (s == null) return const [];
    final cached = await s.db.getKv('docks');
    if (cached != null) {
      unawaited(refresh());
      return _decode(cached);
    }
    return _fetch();
  }

  List<Dock> _decode(String raw) => (jsonDecode(raw) as List)
      .whereType<Map<String, dynamic>>()
      .map(Dock.fromJson)
      .toList();

  Future<List<Dock>> _fetch() async {
    final s = ref.read(chatSessionProvider);
    final list = await ref
        .read(apiClientProvider)
        .get<List<dynamic>>('/v1/docks', query: {'mine': '1'});
    final docks = list
        .whereType<Map<String, dynamic>>()
        .map(Dock.fromJson)
        .toList();
    await s?.db.setKv(
      'docks',
      jsonEncode(docks.map((d) => d.toJson()).toList()),
    );
    return docks;
  }

  Future<void> refresh() async {
    try {
      final d = await _fetch();
      state = AsyncData(d);
    } on Object catch (e, st) {
      if (!state.hasValue) state = AsyncError(e, st);
    }
  }

  Future<Dock> join(String dockId, {String? inviteCode}) async {
    await ref
        .read(apiClientProvider)
        .post<dynamic>(
          '/v1/docks/$dockId/join',
          body: {'invite_code': ?inviteCode},
        );
    await refresh();
    await ref.read(chatSessionProvider)?.sync.refreshChats();
    return state.value!.firstWhere((d) => d.id == dockId);
  }

  Future<Dock> joinByCode(String code) async {
    final r = await ref
        .read(apiClientProvider)
        .post<Map<String, dynamic>>(
          '/v1/docks/join-by-code',
          body: {'invite_code': code.trim()},
        );
    final d = Dock.fromJson(r);
    await refresh();
    await ref.read(chatSessionProvider)?.sync.refreshChats();
    return d;
  }

  Future<void> leave(String dockId) async {
    await ref.read(apiClientProvider).post<dynamic>('/v1/docks/$dockId/leave');
    await refresh();
    await ref.read(chatSessionProvider)?.sync.refreshChats();
  }
}

final dockByIdProvider = Provider.family<Dock?, String>((ref, id) {
  final list = ref.watch(docksProvider).value ?? const [];
  for (final d in list) {
    if (d.id == id) return d;
  }
  return null;
});
