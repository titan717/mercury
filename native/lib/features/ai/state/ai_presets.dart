import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/providers.dart';
import '../../../core/storage/secure_store.dart';
import '../data/ai_models.dart';
import '../data/effort.dart';

/// A provider preset: which service, the user's key (secure storage only)
/// and a default model for new chats.
class AiPreset {
  const AiPreset({
    required this.provider,
    required this.hasKey,
    required this.defaultModel,
  });
  final AiProvider provider;
  final bool hasKey;
  final String defaultModel;

  String get label =>
      provider == AiProvider.openrouter ? 'OpenRouter' : 'Google Gemini';
  String get keyHint =>
      provider == AiProvider.openrouter ? 'sk-or-v1-…' : 'AIza…';
  String get keyUrl => provider == AiProvider.openrouter
      ? 'https://openrouter.ai/settings/keys'
      : 'https://aistudio.google.com/app/apikey';
}

String defaultModelFor(AiProvider p) =>
    p == AiProvider.openrouter ? 'openrouter/auto' : 'gemini-3.8-flash';

class AiSettings {
  const AiSettings({
    required this.active,
    required this.presets,
    required this.effort,
  });
  final AiProvider active;
  final Map<AiProvider, AiPreset> presets;
  final Effort effort;

  AiPreset get current => presets[active]!;

  AiSettings copyWith({
    AiProvider? active,
    Map<AiProvider, AiPreset>? presets,
    Effort? effort,
  }) => AiSettings(
    active: active ?? this.active,
    presets: presets ?? this.presets,
    effort: effort ?? this.effort,
  );
}

/// Persists provider choice, default models and effort in shared_prefs;
/// keys live only in the platform keychain.
class AiSettingsController extends AsyncNotifier<AiSettings> {
  SecureStore get _secure => ref.read(secureStoreProvider);
  static String _keyName(AiProvider p) => 'mercury.ai.key.${p.name}';

  @override
  Future<AiSettings> build() async {
    final prefs = await SharedPreferences.getInstance();
    final presets = <AiProvider, AiPreset>{};
    for (final p in AiProvider.values) {
      final key = await _secure.read(_keyName(p));
      presets[p] = AiPreset(
        provider: p,
        hasKey: key != null && key.isNotEmpty,
        defaultModel:
            prefs.getString('ai.model.${p.name}') ?? defaultModelFor(p),
      );
    }
    final active = AiProvider.values.firstWhere(
      (p) => p.name == prefs.getString('ai.provider'),
      orElse: () => AiProvider.openrouter,
    );
    return AiSettings(
      active: active,
      presets: presets,
      effort: Effort.parse(prefs.getString('ai.effort')),
    );
  }

  Future<String?> keyFor(AiProvider p) => _secure.read(_keyName(p));

  Future<void> setKey(AiProvider p, String? key) async {
    final k = key?.trim() ?? '';
    if (k.isEmpty) {
      await _secure.delete(_keyName(p));
    } else {
      await _secure.write(_keyName(p), k);
    }
    _patch(
      p,
      (x) => AiPreset(
        provider: p,
        hasKey: k.isNotEmpty,
        defaultModel: x.defaultModel,
      ),
    );
  }

  Future<void> setDefaultModel(AiProvider p, String model) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ai.model.${p.name}', model);
    _patch(
      p,
      (x) => AiPreset(provider: p, hasKey: x.hasKey, defaultModel: model),
    );
  }

  Future<void> setActive(AiProvider p) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ai.provider', p.name);
    final s = state.value;
    if (s != null) state = AsyncData(s.copyWith(active: p));
  }

  Future<void> setEffort(Effort e) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ai.effort', e.name);
    final s = state.value;
    if (s != null) state = AsyncData(s.copyWith(effort: e));
  }

  void _patch(AiProvider p, AiPreset Function(AiPreset) f) {
    final s = state.value;
    if (s == null) return;
    state = AsyncData(s.copyWith(presets: {...s.presets, p: f(s.presets[p]!)}));
  }
}

final aiSettingsProvider =
    AsyncNotifierProvider<AiSettingsController, AiSettings>(
      AiSettingsController.new,
    );
