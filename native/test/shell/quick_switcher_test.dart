import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mercury/features/shell/quick_switcher.dart';

SwitchTarget t(String title, [String sub = 'Direct message']) => SwitchTarget(
  title: title,
  subtitle: sub,
  path: '/x/$title',
  icon: Icons.chat,
);

void main() {
  final all = [
    t('Grace Hopper'),
    t('general', 'Channel in Builders'),
    t('Ada'),
    t('the-hopper-club', 'Dock'),
  ];

  test('empty query returns everything in order', () {
    expect(rankTargets(all, '').length, 4);
  });

  test('prefix beats word prefix beats substring', () {
    final r = rankTargets([t('xhop'), t('the hop'), t('hopscotch')], 'hop');
    expect(r.map((e) => e.title), ['hopscotch', 'the hop', 'xhop']);
  });

  test('matches subtitles last and drops non-matches', () {
    final r = rankTargets(all, 'builders');
    expect(r.single.title, 'general');
    expect(rankTargets(all, 'zzz'), isEmpty);
  });
}
