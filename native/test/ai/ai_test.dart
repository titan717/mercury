import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mercury/features/ai/data/ai_models.dart';
import 'package:mercury/features/ai/data/ai_stream.dart';
import 'package:mercury/features/ai/data/effort.dart';
import 'package:mercury/features/ai/state/ai_chats.dart';

Stream<List<int>> chunks(List<String> parts) =>
    Stream.fromIterable(parts.map(utf8.encode));

void main() {
  group('parseSse', () {
    test('parses events split across chunks and skips heartbeats', () async {
      final events = await parseSse(
        chunks([
          'data: {"type":"run","run_id":"r1"}\n\n: beat\n\n',
          'data: {"type":"text","del',
          'ta":"Hel"}\n\ndata: {"type":"text","delta":"lo ✓"}\n\n',
          'data: {"type":"done","reason":"stop"}\n\n',
        ]),
      ).toList();
      expect(events.map((e) => e.type), ['run', 'text', 'text', 'done']);
      expect(events[0].data['run_id'], 'r1');
      expect(
        events.where((e) => e.type == 'text').map((e) => e.delta).join(),
        'Hello ✓',
      );
    });

    test('ignores malformed frames', () async {
      final events = await parseSse(
        chunks(['data: {nope\n\ndata: {"type":"done"}\n\n']),
      ).toList();
      expect(events.single.type, 'done');
    });

    test('handles multi-byte characters split between chunks', () async {
      final bytes = utf8.encode('data: {"type":"text","delta":"é"}\n\n');
      final events = await parseSse(
        Stream.fromIterable([bytes.sublist(0, 30), bytes.sublist(30)]),
      ).toList();
      expect(events.single.delta, 'é');
    });
  });

  group('models', () {
    final all = [
      AiModel.fromOpenRouter({
        'id': 'a/free',
        'name': 'Alpha Free',
        'pricing': {'prompt': '0', 'completion': '0'},
      }),
      AiModel.fromOpenRouter({
        'id': 'b/paid',
        'name': 'Beta',
        'pricing': {'prompt': '0.000001', 'completion': '0.000002'},
      }),
      const AiModel(id: 'gemini-x', name: 'Gemini X'),
    ];

    test('free means both prices are zero', () {
      expect(all[0].isFree, isTrue);
      expect(all[1].isFree, isFalse);
      expect(all[2].isFree, isFalse);
      expect(all[0].priceLabel, 'Free');
      expect(all[1].priceLabel, r'$1.00 in · $2.00 out per 1M');
      expect(all[2].priceLabel, 'Price set by provider');
    });

    test('filters by price and search', () {
      expect(filterModels(all, price: PriceFilter.free).map((m) => m.id), [
        'a/free',
      ]);
      expect(filterModels(all, price: PriceFilter.paid).map((m) => m.id), [
        'b/paid',
        'gemini-x',
      ]);
      expect(filterModels(all, query: 'BETA').map((m) => m.id), ['b/paid']);
      expect(filterModels(all, query: 'gemini').map((m) => m.id), ['gemini-x']);
    });

    test('json round trip', () {
      final m = AiModel.fromJson(all[1].toJson());
      expect(m.prompt, all[1].prompt);
      expect(m.name, 'Beta');
    });
  });

  group('effort and chats', () {
    test('effort slider maps to the five presets', () {
      expect(effortAt(0), Effort.instant);
      expect(effortAt(4), Effort.ultra);
      expect(effortAt(9), Effort.ultra);
      expect(Effort.parse('nope'), Effort.medium);
      expect(Effort.values.map((e) => e.steps), [2, 4, 10, 20, 40]);
    });

    test('a streaming reply is saved as stopped', () {
      const i = AiItem(
        role: 'assistant',
        text: 'hi',
        status: AiItemStatus.streaming,
      );
      expect(AiItem.fromJson(i.toJson()).status, AiItemStatus.stopped);
    });

    test('titles are trimmed', () {
      expect(titleFrom('  hello   world '), 'hello world');
      expect(titleFrom('x' * 60).length, 48);
      expect(titleFrom(''), 'New chat');
    });
  });
}
