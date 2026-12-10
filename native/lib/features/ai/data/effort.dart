/// Effort presets, same as the web client and server (`EFFORT_STEPS`).
enum Effort {
  instant('Instant', 'No reasoning, up to 2 steps', 2),
  low('Low', 'Light reasoning, up to 4 steps', 4),
  medium('Medium', 'Balanced reasoning, up to 10 steps', 10),
  high('High', 'Deep reasoning, up to 20 steps', 20),
  ultra('Ultra', 'Maximum reasoning, up to 40 steps', 40);

  const Effort(this.label, this.blurb, this.steps);
  final String label;
  final String blurb;
  final int steps;

  static Effort parse(String? v) =>
      Effort.values.firstWhere((e) => e.name == v, orElse: () => Effort.medium);
}
