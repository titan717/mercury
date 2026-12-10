import 'package:material_ui/material_ui.dart';

import '../../app/theme/tokens.dart';

class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 48});
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Mercury',
    image: true,
    child: ClipRRect(
      borderRadius: BorderRadius.circular(size * 0.28),
      child: Image.asset(
        'assets/images/logo-mark.png',
        width: size,
        height: size,
        filterQuality: FilterQuality.medium,
      ),
    ),
  );
}

/// Branded startup animation: the mark scales in with an ember glow pulse.
class BrandSplash extends StatefulWidget {
  const BrandSplash({super.key});

  @override
  State<BrandSplash> createState() => _BrandSplashState();
}

class _BrandSplashState extends State<BrandSplash>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      body: Center(
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, child) {
            final t = Motion.easeInOut.transform(_c.value);
            return Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: p.accentSolid.withValues(alpha: 0.10 + 0.20 * t),
                    blurRadius: 40 + 30 * t,
                    spreadRadius: 4 + 8 * t,
                  ),
                ],
              ),
              child: Transform.scale(scale: 0.94 + 0.06 * t, child: child),
            );
          },
          child: const BrandMark(size: 88),
        ),
      ),
    );
  }
}
