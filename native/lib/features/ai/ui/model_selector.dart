import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/ui/states.dart';
import '../data/ai_models.dart';
import '../data/effort.dart';
import '../state/ai_chats.dart';
import '../state/ai_presets.dart';

/// Bottom sheet: provider, search, free/paid filter. Returns the choice.
Future<(AiProvider, String)?> showModelSelector(
  BuildContext context, {
  required AiProvider provider,
  required String current,
}) => showModalBottomSheet<(AiProvider, String)>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => FractionallySizedBox(
    heightFactor: 0.85,
    child: ModelSelector(provider: provider, current: current),
  ),
);

class ModelSelector extends ConsumerStatefulWidget {
  const ModelSelector({
    super.key,
    required this.provider,
    required this.current,
  });
  final AiProvider provider;
  final String current;
  @override
  ConsumerState<ModelSelector> createState() => _ModelSelectorState();
}

class _ModelSelectorState extends ConsumerState<ModelSelector> {
  late AiProvider _provider = widget.provider;
  String _q = '';
  PriceFilter _price = PriceFilter.all;

  Future<void> _refresh() async {
    final key = await ref.read(aiSettingsProvider.notifier).keyFor(_provider);
    await ref
        .read(modelCatalogProvider)
        .models(_provider, key: key, force: true);
    ref.invalidate(aiModelsProvider(_provider));
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final models = ref.watch(aiModelsProvider(_provider));
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Space.s4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Choose a model',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              IconButton(
                tooltip: 'Refresh list',
                onPressed: _refresh,
                icon: const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          const SizedBox(height: Space.s2),
          SegmentedButton<AiProvider>(
            segments: const [
              ButtonSegment(
                value: AiProvider.openrouter,
                label: Text('OpenRouter'),
              ),
              ButtonSegment(value: AiProvider.gemini, label: Text('Gemini')),
            ],
            selected: {_provider},
            onSelectionChanged: (s) => setState(() => _provider = s.first),
          ),
          const SizedBox(height: Space.s3),
          TextField(
            autofocus: false,
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search_rounded),
              hintText: 'Search models',
            ),
            onChanged: (v) => setState(() => _q = v),
          ),
          const SizedBox(height: Space.s2),
          if (_provider == AiProvider.openrouter)
            Wrap(
              spacing: Space.s2,
              children: [
                for (final f in PriceFilter.values)
                  ChoiceChip(
                    label: Text(switch (f) {
                      PriceFilter.all => 'All',
                      PriceFilter.free => 'Free',
                      PriceFilter.paid => 'Paid',
                    }),
                    selected: _price == f,
                    onSelected: (_) => setState(() => _price = f),
                  ),
              ],
            ),
          const SizedBox(height: Space.s2),
          Expanded(
            child: models.when(
              loading: () => const SkeletonList(avatar: false),
              error: (e, _) => ErrorRetry(
                error: e,
                onRetry: () => ref.invalidate(aiModelsProvider(_provider)),
              ),
              data: (all) {
                final list = filterModels(
                  all,
                  query: _q,
                  price: _provider == AiProvider.openrouter
                      ? _price
                      : PriceFilter.all,
                );
                if (list.isEmpty) {
                  return const EmptyState(
                    icon: Icons.search_off_rounded,
                    title: 'No models match',
                    body: 'Try another search or filter.',
                  );
                }
                return ListView.builder(
                  itemCount: list.length,
                  itemBuilder: (_, i) {
                    final m = list[i];
                    final selected =
                        m.id == widget.current && _provider == widget.provider;
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        m.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      subtitle: Text(
                        '${m.id} · ${m.priceLabel}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: m.isFree ? p.success : p.text3),
                      ),
                      trailing: selected
                          ? Icon(Icons.check_rounded, color: p.accent)
                          : null,
                      onTap: () => Navigator.of(context).pop((_provider, m.id)),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// Bottom sheet with the Instant → Ultra effort slider.
Future<void> showEffortSheet(BuildContext context) =>
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (_) => const SafeArea(child: EffortSlider()),
    );

class EffortSlider extends ConsumerWidget {
  const EffortSlider({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final effort = ref.watch(aiSettingsProvider).value?.effort ?? Effort.medium;
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(Space.s4, 0, Space.s4, Space.s4),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Effort: ${effort.label}', style: t.titleMedium),
          const SizedBox(height: Space.s1),
          Text(
            effort.blurb,
            style: t.bodyMedium?.copyWith(color: context.palette.text2),
          ),
          Semantics(
            label: 'Effort',
            value: effort.label,
            child: Slider(
              value: effort.index.toDouble(),
              max: (Effort.values.length - 1).toDouble(),
              divisions: Effort.values.length - 1,
              label: effort.label,
              onChanged: (v) =>
                  ref.read(aiSettingsProvider.notifier).setEffort(effortAt(v)),
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (final e in Effort.values) Text(e.label, style: t.labelSmall),
            ],
          ),
        ],
      ),
    );
  }
}
