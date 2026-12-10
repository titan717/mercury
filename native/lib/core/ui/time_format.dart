import 'package:intl/intl.dart';

/// "14:05" today, "Mon" this week, "12 Dec" this year, else "12/12/25".
String shortTime(DateTime t, {DateTime? now}) {
  final n = now ?? DateTime.now();
  final l = t.toLocal();
  final today = DateTime(n.year, n.month, n.day);
  final day = DateTime(l.year, l.month, l.day);
  final diff = today.difference(day).inDays;
  if (diff == 0) return DateFormat.Hm().format(l);
  if (diff == 1) return 'Yesterday';
  if (diff < 7) return DateFormat.E().format(l);
  if (l.year == n.year) return DateFormat.MMMd().format(l);
  return DateFormat.yMd().format(l);
}

String dayLabel(DateTime t, {DateTime? now}) {
  final n = now ?? DateTime.now();
  final l = t.toLocal();
  final diff = DateTime(
    n.year,
    n.month,
    n.day,
  ).difference(DateTime(l.year, l.month, l.day)).inDays;
  if (diff == 0) return 'Today';
  if (diff == 1) return 'Yesterday';
  if (l.year == n.year) return DateFormat.MMMMEEEEd().format(l);
  return DateFormat.yMMMMd().format(l);
}

String clockTime(DateTime t) => DateFormat.Hm().format(t.toLocal());
