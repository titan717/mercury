import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../data/ai_models.dart';
import '../state/ai_chats.dart';
import '../state/ai_presets.dart';
import 'model_selector.dart';

/// Settings section: provider presets (OpenRouter, Gemini) with a key,
/// default model and Test connection.
class AiProvidersSection extends ConsumerWidget {
  const AiProvidersSection({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(aiSettingsProvider).value;
    if (s == null) {
      return const SizedBox(
        height: 120,
        child: Center(child: CircularProgressIndicator()),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final p in AiProvider.values)
          _PresetCard(preset: s.presets[p]!, active: s.active == p),
        Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s4,
            vertical: Space.s2,
          ),
          child: Text(
            'Keys are kept in this device’s secure storage and are sent only to the Mercury AI service with each request. AI chats are not end-to-end encrypted.',
            style: Theme.of(context).textTheme.bodySmall
                ?.copyWith(color: context.palette.text3),
          ),
        ),
      ],
    );
  }
}

/// Full-screen version (opened from AI chat when a key is missing).
class AiProvidersScreen extends StatelessWidget {
  const AiProvidersScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('AI providers')),
    body: ListView(
      padding: const EdgeInsets.symmetric(vertical: Space.s2),
      children: const [AiProvidersSection()],
    ),
  );
}

class _PresetCard extends ConsumerStatefulWidget {
  const _PresetCard({required this.preset, required this.active});
  final AiPreset preset;
  final bool active;
  @override
  ConsumerState<_PresetCard> createState() => _PresetCardState();
}

class _PresetCardState extends ConsumerState<_PresetCard> {
  final _key = TextEditingController();
  bool _testing = false;
  String? _result;
  bool _ok = false;

  @override
  void dispose() {
    _key.dispose();
    super.dispose();
  }

  AiSettingsController get _ctl => ref.read(aiSettingsProvider.notifier);

  Future<void> _save() async {
    if (_key.text.trim().isEmpty) return;
    await _ctl.setKey(widget.preset.provider, _key.text);
    _key.clear();
    ref.invalidate(aiModelsProvider(widget.preset.provider));
    await _test();
  }

  Future<void> _test() async {
    final key = await _ctl.keyFor(widget.preset.provider);
    if (key == null || key.isEmpty) {
      setState(() {
        _ok = false;
        _result = 'Add a key first.';
      });
      return;
    }
    setState(() {
      _testing = true;
      _result = null;
    });
    try {
      final r = await ref
          .read(aiClientProvider)
          .test(widget.preset.provider, key);
      if (mounted) {
        setState(() {
          _ok = true;
          _result = r;
        });
      }
    } on Object catch (e) {
      if (mounted) {
        setState(() {
          _ok = false;
          _result = ApiError.from(e).message;
        });
      }
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pr = widget.preset;
    final p = context.palette;
    return Card(
      margin: const EdgeInsets.symmetric(
        horizontal: Space.s4,
        vertical: Space.s2,
      ),
      child: Padding(
        padding: const EdgeInsets.all(Space.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    pr.label,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                ),
                if (widget.active)
                  Chip(
                    label: const Text('In use'),
                    visualDensity: VisualDensity.compact,
                  )
                else
                  TextButton(
                    onPressed: () => _ctl.setActive(pr.provider),
                    child: const Text('Use'),
                  ),
              ],
            ),
            const SizedBox(height: Space.s1),
            Text(
              pr.hasKey ? 'Key saved' : 'No key yet',
              style: TextStyle(color: pr.hasKey ? p.success : p.text3),
            ),
            const SizedBox(height: Space.s3),
            TextField(
              controller: _key,
              obscureText: true,
              autocorrect: false,
              enableSuggestions: false,
              decoration: InputDecoration(
                labelText: pr.hasKey ? 'Replace key' : 'API key',
                hintText: pr.keyHint,
              ),
              onSubmitted: (_) => _save(),
            ),
            const SizedBox(height: Space.s2),
            Wrap(
              spacing: Space.s2,
              runSpacing: Space.s2,
              children: [
                FilledButton(onPressed: _save, child: const Text('Save key')),
                OutlinedButton(
                  onPressed: _testing ? null : _test,
                  child: _testing
                      ? const SizedBox.square(
                          dimension: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Test connection'),
                ),
                if (pr.hasKey)
                  TextButton(
                    onPressed: () => _ctl.setKey(pr.provider, null),
                    child: Text(
                      'Remove key',
                      style: TextStyle(color: p.danger),
                    ),
                  ),
                TextButton(
                  onPressed: () => launchUrl(
                    Uri.parse(pr.keyUrl),
                    mode: LaunchMode.externalApplication,
                  ),
                  child: const Text('Get a key'),
                ),
              ],
            ),
            if (_result != null) ...[
              const SizedBox(height: Space.s2),
              Text(
                _result!,
                style: TextStyle(color: _ok ? p.success : p.danger),
              ),
            ],
            const Divider(height: Space.s6),
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Default model'),
              subtitle: Text(pr.defaultModel),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () async {
                final r = await showModelSelector(
                  context,
                  provider: pr.provider,
                  current: pr.defaultModel,
                );
                if (r != null) {
                  await _ctl.setDefaultModel(r.$1, r.$2);
                }
              },
            ),
          ],
        ),
      ),
    );
  }
}
