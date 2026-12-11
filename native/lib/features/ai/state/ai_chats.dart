import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_error.dart';
import '../../../core/log/app_log.dart';
import '../../../core/providers.dart';
import '../../chats/state/chat_session.dart';
import '../data/ai_models.dart';
import '../data/ai_stream.dart';
import '../data/effort.dart';
import 'ai_presets.dart';

enum AiItemStatus { streaming, done, stopped, error }

class AiItem {
  const AiItem({
    required this.role,
    required this.text,
    this.reasoning = '',
    this.status = AiItemStatus.done,
    this.error,
    this.model,
    this.retryAfter,
  });

  factory AiItem.fromJson(Map<String, dynamic> j) => AiItem(
    role: j['role'] as String,
    text: (j['text'] as String?) ?? '',
    reasoning: (j['reasoning'] as String?) ?? '',
    status: AiItemStatus.values.firstWhere(
      (s) => s.name == j['status'],
      orElse: () => AiItemStatus.done,
    ),
    error: j['error'] as String?,
    model: j['model'] as String?,
  );

  final String role;
  final String text;
  final String reasoning;
  final AiItemStatus status;
  final String? error;
  final String? model;
  final Duration? retryAfter;

  bool get isUser => role == 'user';

  AiItem copyWith({
    String? text,
    String? reasoning,
    AiItemStatus? status,
    String? error,
    Duration? retryAfter,
  }) => AiItem(
    role: role,
    text: text ?? this.text,
    reasoning: reasoning ?? this.reasoning,
    status: status ?? this.status,
    error: error ?? this.error,
    model: model,
    retryAfter: retryAfter ?? this.retryAfter,
  );

  Map<String, dynamic> toJson() => {
    'role': role,
    'text': text,
    if (reasoning.isNotEmpty) 'reasoning': reasoning,
    // A reply interrupted by an app exit is saved as stopped.
    'status': status == AiItemStatus.streaming
        ? AiItemStatus.stopped.name
        : status.name,
    'error': ?error,
    'model': ?model,
  };
}

class AiChat {
  const AiChat({
    required this.id,
    required this.title,
    required this.createdAt,
    required this.updatedAt,
    required this.items,
    required this.provider,
    required this.model,
  });

  factory AiChat.fromJson(Map<String, dynamic> j) => AiChat(
    id: j['id'] as String,
    title: (j['title'] as String?) ?? 'New chat',
    createdAt: DateTime.fromMillisecondsSinceEpoch(j['createdAt'] as int),
    updatedAt: DateTime.fromMillisecondsSinceEpoch(j['updatedAt'] as int),
    items: (j['items'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(AiItem.fromJson)
        .toList(),
    provider: AiProvider.values.firstWhere(
      (p) => p.name == j['provider'],
      orElse: () => AiProvider.openrouter,
    ),
    model: (j['model'] as String?) ?? 'openrouter/auto',
  );

  final String id;
  final String title;
  final DateTime createdAt;
  final DateTime updatedAt;
  final List<AiItem> items;
  final AiProvider provider;

  /// Last model used in this chat.
  final String model;

  bool get busy =>
      items.isNotEmpty && items.last.status == AiItemStatus.streaming;

  AiChat copyWith({
    String? title,
    DateTime? updatedAt,
    List<AiItem>? items,
    AiProvider? provider,
    String? model,
  }) => AiChat(
    id: id,
    title: title ?? this.title,
    createdAt: createdAt,
    updatedAt: updatedAt ?? this.updatedAt,
    items: items ?? this.items,
    provider: provider ?? this.provider,
    model: model ?? this.model,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'title': title,
    'createdAt': createdAt.millisecondsSinceEpoch,
    'updatedAt': updatedAt.millisecondsSinceEpoch,
    'items': items.map((i) => i.toJson()).toList(),
    'provider': provider.name,
    'model': model,
  };
}

String titleFrom(String text) {
  final t = text.trim().replaceAll(RegExp(r'\s+'), ' ');
  if (t.isEmpty) return 'New chat';
  return t.length <= 48 ? t : '${t.substring(0, 47)}…';
}

/// AI chats are stored on this device only, in the signed-in user's local
/// database (the web keeps them in localStorage). They are not end-to-end
/// encrypted: the text goes to the AI service and the chosen provider.
class AiChatsController extends AsyncNotifier<List<AiChat>> {
  static const _kvKey = 'ai.chats';
  static const maxChats = 200;
  static const maxItems = 400;

  final _runs = <String, ({CancelToken cancel, String? runId})>{};
  Timer? _saveTimer;

  @override
  Future<List<AiChat>> build() async {
    ref.onDispose(() {
      _saveTimer?.cancel();
      for (final r in _runs.values) {
        r.cancel.cancel();
      }
    });
    final session = ref.watch(chatSessionProvider);
    if (session == null) return const [];
    final raw = await session.db.getKv(_kvKey);
    if (raw == null) return const [];
    try {
      final list =
          (jsonDecode(raw) as List)
              .whereType<Map<String, dynamic>>()
              .map(AiChat.fromJson)
              .toList()
            ..sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
      return list;
    } on Object catch (e) {
      AppLog.warn('ai', 'could not read saved AI chats: $e');
      return const [];
    }
  }

  List<AiChat> get _list => state.value ?? const [];

  AiChat? chat(String id) {
    for (final c in _list) {
      if (c.id == id) return c;
    }
    return null;
  }

  void _put(AiChat c, {bool saveNow = false}) {
    final list = [c, ..._list.where((x) => x.id != c.id)]
      ..sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
    state = AsyncData(list.take(maxChats).toList());
    _scheduleSave(now: saveNow);
  }

  void _scheduleSave({bool now = false}) {
    _saveTimer?.cancel();
    _saveTimer = Timer(
      now ? Duration.zero : const Duration(milliseconds: 800),
      () async {
        final session = ref.read(chatSessionProvider);
        if (session == null) return;
        await session.db.setKv(
          _kvKey,
          jsonEncode(_list.map((c) => c.toJson()).toList()),
        );
      },
    );
  }

  Future<AiChat> create() async {
    final s = await ref.read(aiSettingsProvider.future);
    final now = DateTime.now();
    final c = AiChat(
      id: 'ai_${now.microsecondsSinceEpoch.toRadixString(36)}',
      title: 'New chat',
      createdAt: now,
      updatedAt: now,
      items: const [],
      provider: s.active,
      model: s.current.defaultModel,
    );
    _put(c, saveNow: true);
    return c;
  }

  void rename(String id, String title) {
    final c = chat(id);
    if (c != null) _put(c.copyWith(title: titleFrom(title)), saveNow: true);
  }

  void delete(String id) {
    stop(id);
    state = AsyncData(_list.where((c) => c.id != id).toList());
    _scheduleSave(now: true);
  }

  /// Picks the model for this chat (remembered per chat).
  void setModel(String id, AiProvider provider, String model) {
    final c = chat(id);
    if (c != null) _put(c.copyWith(provider: provider, model: model));
  }

  Future<void> send(String id, String text) async {
    final c = chat(id);
    final t = text.trim();
    if (c == null || t.isEmpty || c.busy) return;
    final items = [...c.items, AiItem(role: 'user', text: t)];
    final title = c.items.isEmpty ? titleFrom(t) : c.title;
    _put(
      c.copyWith(items: items, title: title, updatedAt: DateTime.now()),
      saveNow: true,
    );
    await _reply(id);
  }

  /// Retries the last failed or stopped reply.
  Future<void> retry(String id) async {
    final c = chat(id);
    if (c == null || c.busy || c.items.isEmpty) return;
    final items = [...c.items];
    if (!items.last.isUser) items.removeLast();
    if (items.isEmpty || !items.last.isUser) return;
    _put(c.copyWith(items: items));
    await _reply(id);
  }

  void stop(String id) {
    final r = _runs.remove(id);
    if (r == null) return;
    final runId = r.runId;
    if (runId != null) unawaited(ref.read(aiClientProvider).stop(runId));
    r.cancel.cancel('stopped');
    _updateLast(id, (i) => i.copyWith(status: AiItemStatus.stopped));
    _scheduleSave(now: true);
  }

  void _updateLast(String id, AiItem Function(AiItem) f) {
    final c = chat(id);
    if (c == null || c.items.isEmpty || c.items.last.isUser) return;
    final items = [...c.items];
    items[items.length - 1] = f(items.last);
    final list = _list
        .map(
          (x) => x.id == id
              ? x.copyWith(items: items, updatedAt: DateTime.now())
              : x,
        )
        .toList();
    state = AsyncData(list);
  }

  Future<void> _reply(String id) async {
    final c = chat(id)!;
    final settings = await ref.read(aiSettingsProvider.future);
    final key = await ref.read(aiSettingsProvider.notifier).keyFor(c.provider);
    final effort = settings.effort;
    final history = c.items
        .where(
          (i) =>
              i.text.isNotEmpty && (i.isUser || i.status == AiItemStatus.done),
        )
        .map((i) => AiTurn(i.role, i.text))
        .toList();
    final trimmed = history.length > 40
        ? history.sublist(history.length - 40)
        : history;
    _put(
      c.copyWith(
        items: [
          ...c.items,
          AiItem(
            role: 'assistant',
            text: '',
            status: AiItemStatus.streaming,
            model: c.model,
          ),
        ],
      ),
    );
    final cancel = CancelToken();
    _runs[id] = (cancel: cancel, runId: null);
    final text = StringBuffer();
    final reasoning = StringBuffer();
    var lastPaint = DateTime.fromMillisecondsSinceEpoch(0);
    void paint({bool force = false}) {
      final now = DateTime.now();
      if (!force &&
          now.difference(lastPaint) < const Duration(milliseconds: 50)) {
        return;
      }
      lastPaint = now;
      _updateLast(
        id,
        (i) =>
            i.copyWith(text: text.toString(), reasoning: reasoning.toString()),
      );
    }

    try {
      final stream = ref
          .read(aiClientProvider)
          .chat(
            provider: c.provider,
            model: c.model,
            effort: effort,
            messages: trimmed,
            key: key,
            cancel: cancel,
          );
      String? failure;
      await for (final ev in stream) {
        if (!_runs.containsKey(id)) break;
        switch (ev.type) {
          case 'run':
            final runId = ev.data['run_id'] as String?;
            _runs[id] = (cancel: cancel, runId: runId);
          case 'text':
            text.write(ev.delta);
            paint();
          case 'reasoning':
            reasoning.write(ev.delta);
            paint();
          case 'activity':
            final label = ev.data['label'] as String?;
            if (label != null && label.isNotEmpty) {
              if (reasoning.isNotEmpty) reasoning.write('\n');
              reasoning.write(label);
              paint();
            }
          case 'error':
            failure =
                (ev.data['message'] as String?) ??
                'The model returned an error.';
          case 'done':
            break;
        }
      }
      if (!_runs.containsKey(id)) return; // stopped by the user
      paint(force: true);
      _updateLast(
        id,
        (i) => failure != null && text.isEmpty
            ? i.copyWith(status: AiItemStatus.error, error: failure)
            : i.copyWith(status: AiItemStatus.done, error: failure),
      );
    } on Object catch (e) {
      if (e is DioException && CancelToken.isCancel(e)) return;
      final err = ApiError.from(e);
      AppLog.warn('ai', 'chat failed: ${err.code} ${err.status ?? ''}');
      _updateLast(
        id,
        (i) => i.copyWith(
          text: text.toString(),
          status: AiItemStatus.error,
          error: err.code == 'missing_key' ? 'missing_key' : err.message,
          retryAfter: err.retryAfter,
        ),
      );
    } finally {
      _runs.remove(id);
      _scheduleSave(now: true);
    }
  }
}

final aiClientProvider = Provider<AiClient>(
  (ref) => AiClient(ref.watch(apiClientProvider)),
);

final modelCatalogProvider = Provider<ModelCatalog>(
  (ref) => ModelCatalog(api: ref.watch(apiClientProvider)),
);

final aiChatsProvider = AsyncNotifierProvider<AiChatsController, List<AiChat>>(
  AiChatsController.new,
);

final aiChatProvider = Provider.family<AiChat?, String>((ref, id) {
  for (final c in ref.watch(aiChatsProvider).value ?? const <AiChat>[]) {
    if (c.id == id) return c;
  }
  return null;
});

/// Models for a provider (cached; fallback list when offline).
final aiModelsProvider = FutureProvider.family<List<AiModel>, AiProvider>((
  ref,
  p,
) async {
  final key = await ref.read(aiSettingsProvider.notifier).keyFor(p);
  return ref.read(modelCatalogProvider).models(p, key: key);
});

/// Effort helper for the UI.
Effort effortAt(double v) =>
    Effort.values[v.round().clamp(0, Effort.values.length - 1)];
