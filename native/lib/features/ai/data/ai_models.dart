import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/api/api_client.dart';
import '../../../core/log/app_log.dart';

enum AiProvider { openrouter, gemini }

class AiModel {
  const AiModel({
    required this.id,
    required this.name,
    this.prompt,
    this.completion,
    this.context,
  });

  factory AiModel.fromOpenRouter(Map<String, dynamic> j) {
    final p = j['pricing'] is Map
        ? (j['pricing'] as Map).cast<String, dynamic>()
        : const <String, dynamic>{};
    double? num_(Object? v) => v == null ? null : double.tryParse('$v');
    return AiModel(
      id: j['id'] as String,
      name: (j['name'] as String?) ?? j['id'] as String,
      prompt: num_(p['prompt']),
      completion: num_(p['completion']),
      context: (j['context_length'] as num?)?.toInt(),
    );
  }

  factory AiModel.fromJson(Map<String, dynamic> j) => AiModel(
    id: j['id'] as String,
    name: (j['name'] as String?) ?? j['id'] as String,
    prompt: (j['prompt'] as num?)?.toDouble(),
    completion: (j['completion'] as num?)?.toDouble(),
    context: (j['context'] as num?)?.toInt(),
  );

  final String id;
  final String name;

  /// USD per token; null when the provider doesn't publish prices.
  final double? prompt;
  final double? completion;
  final int? context;

  /// Free means both prices are published and zero (OpenRouter convention).
  bool get isFree => prompt == 0 && completion == 0;
  bool get priceKnown => prompt != null && completion != null;

  /// "$0.15 / $0.60 per 1M tokens" style label.
  String get priceLabel {
    if (!priceKnown) return 'Price set by provider';
    if (isFree) return 'Free';
    String f(double v) {
      final m = v * 1e6;
      return m >= 10
          ? '\$${m.toStringAsFixed(0)}'
          : '\$${m.toStringAsFixed(2)}';
    }

    return '${f(prompt!)} in · ${f(completion!)} out per 1M';
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'prompt': prompt,
    'completion': completion,
    'context': context,
  };
}

/// Used when the network and cache are both unavailable.
const bundledModels = <AiModel>[
  AiModel(id: 'openrouter/auto', name: 'Auto (best for the prompt)'),
  AiModel(id: 'openrouter/free', name: 'Free router', prompt: 0, completion: 0),
  AiModel(
    id: 'google/gemini-2.5-flash',
    name: 'Google: Gemini 2.5 Flash',
    prompt: 0.0000003,
    completion: 0.0000025,
  ),
  AiModel(
    id: 'openai/gpt-4o-mini',
    name: 'OpenAI: GPT-4o mini',
    prompt: 0.00000015,
    completion: 0.0000006,
  ),
  AiModel(
    id: 'anthropic/claude-3.5-haiku',
    name: 'Anthropic: Claude 3.5 Haiku',
    prompt: 0.0000008,
    completion: 0.000004,
  ),
  AiModel(
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Meta: Llama 3.3 70B (free)',
    prompt: 0,
    completion: 0,
  ),
  AiModel(
    id: 'deepseek/deepseek-chat-v3-0324:free',
    name: 'DeepSeek V3 (free)',
    prompt: 0,
    completion: 0,
  ),
];

const bundledGeminiModels = <AiModel>[
  AiModel(id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash'),
  AiModel(id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite'),
];

/// Model list with a TTL cache (shared_preferences) and a bundled fallback.
///
/// OpenRouter's public catalog (`openrouter.ai/api/v1/models`, no key, no
/// user data) is the source of prices. Gemini models come through the
/// Mercury AI service with the user's key.
class ModelCatalog {
  ModelCatalog({
    required this.api,
    Dio? public,
    this.ttl = const Duration(hours: 6),
  }) : _public =
           public ??
           Dio(
             BaseOptions(
               connectTimeout: const Duration(seconds: 10),
               receiveTimeout: const Duration(seconds: 20),
             ),
           );

  final ApiClient api;
  final Dio _public;
  final Duration ttl;

  static String _key(AiProvider p) => 'ai.models.${p.name}';

  Future<List<AiModel>> models(
    AiProvider provider, {
    String? key,
    bool force = false,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final cached = _read(prefs.getString(_key(provider)));
    if (!force &&
        cached != null &&
        DateTime.now().difference(cached.at) < ttl) {
      return cached.models;
    }
    try {
      final fresh = provider == AiProvider.openrouter
          ? await _openRouter()
          : await _gemini(key);
      if (fresh.isNotEmpty) {
        await prefs.setString(
          _key(provider),
          jsonEncode({
            'at': DateTime.now().millisecondsSinceEpoch,
            'models': fresh.map((m) => m.toJson()).toList(),
          }),
        );
        return fresh;
      }
    } on Object catch (e) {
      AppLog.warn('ai', 'model list failed: $e');
    }
    if (cached != null) return cached.models;
    return provider == AiProvider.openrouter
        ? bundledModels
        : bundledGeminiModels;
  }

  Future<List<AiModel>> _openRouter() async {
    final r = await _public.get<Map<String, dynamic>>(
      'https://openrouter.ai/api/v1/models',
    );
    final data = (r.data?['data'] as List? ?? const [])
        .whereType<Map<String, dynamic>>();
    final list = data.map(AiModel.fromOpenRouter).toList()
      ..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
    return [
      bundledModels.first,
      ...list.where((m) => m.id != 'openrouter/auto'),
    ];
  }

  Future<List<AiModel>> _gemini(String? key) async {
    if (key == null || key.isEmpty) return bundledGeminiModels;
    final r = await api.dio.get<Map<String, dynamic>>(
      '/ai/v1/models',
      queryParameters: {'provider': 'gemini'},
      options: Options(headers: {'x-provider-key': key}),
    );
    return (r.data?['models'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(
          (m) => AiModel(
            id: m['id'] as String,
            name: (m['name'] as String?) ?? m['id'] as String,
          ),
        )
        .toList();
  }

  static ({DateTime at, List<AiModel> models})? _read(String? raw) {
    if (raw == null) return null;
    try {
      final j = jsonDecode(raw) as Map<String, dynamic>;
      return (
        at: DateTime.fromMillisecondsSinceEpoch(j['at'] as int),
        models: (j['models'] as List)
            .whereType<Map<String, dynamic>>()
            .map(AiModel.fromJson)
            .toList(),
      );
    } on Object {
      return null;
    }
  }
}

/// Free / paid / all filter for the selector.
enum PriceFilter { all, free, paid }

List<AiModel> filterModels(
  List<AiModel> all, {
  String query = '',
  PriceFilter price = PriceFilter.all,
}) {
  final q = query.trim().toLowerCase();
  return all.where((m) {
    if (price == PriceFilter.free && !m.isFree) return false;
    if (price == PriceFilter.paid && m.isFree) return false;
    if (q.isEmpty) return true;
    return m.id.toLowerCase().contains(q) || m.name.toLowerCase().contains(q);
  }).toList();
}
