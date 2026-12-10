import 'package:material_ui/material_ui.dart';

/// Design tokens exported from the web app (`src/styles/tokens.css`).
/// 4 px grid, squircle radii 8/12/16/24, ember accent, dark-first.
abstract final class Space {
  static const double s1 = 4;
  static const double s2 = 8;
  static const double s3 = 12;
  static const double s4 = 16;
  static const double s5 = 20;
  static const double s6 = 24;
  static const double s8 = 32;
  static const double s10 = 40;
  static const double s12 = 48;
}

abstract final class Radii {
  static const double xs = 6;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double bubble = 20;
  static const double pill = 999;
}

abstract final class Motion {
  static const micro = Duration(milliseconds: 120);
  static const fast = Duration(milliseconds: 180);
  static const med = Duration(milliseconds: 260);
  static const slow = Duration(milliseconds: 400);
  static const hero = Duration(milliseconds: 700);
  static const easeOut = Cubic(0.22, 1, 0.36, 1);
  static const easeInOut = Cubic(0.65, 0, 0.35, 1);
}

abstract final class Layout {
  static const double rail = 72;
  static const double list = 340;
  static const double info = 320;
  static const double header = 64;
  static const double bottomNav = 64;

  /// At or above this width the desktop three-pane layout is used.
  static const double wide = 900;
  static const double extraWide = 1240;
}

/// One palette (dark, black or light), mirroring the CSS variables.
@immutable
class MercuryPalette extends ThemeExtension<MercuryPalette> {
  const MercuryPalette({
    required this.bg,
    required this.surface1,
    required this.surface2,
    required this.surface3,
    required this.surface4,
    required this.border,
    required this.borderStrong,
    required this.text,
    required this.text2,
    required this.text3,
    required this.accent,
    required this.accentSolid,
    required this.accent2,
    required this.onAccent,
    required this.online,
    required this.success,
    required this.warning,
    required this.danger,
  });

  final Color bg;
  final Color surface1;
  final Color surface2;
  final Color surface3;
  final Color surface4;
  final Color border;
  final Color borderStrong;
  final Color text;
  final Color text2;
  final Color text3;
  final Color accent;
  final Color accentSolid;
  final Color accent2;
  final Color onAccent;
  final Color online;
  final Color success;
  final Color warning;
  final Color danger;

  LinearGradient get accentFill => const LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFFF8A2A), Color(0xFFFE5A1B)],
  );

  static const dark = MercuryPalette(
    bg: Color(0xFF0B0A09),
    surface1: Color(0xFF141211),
    surface2: Color(0xFF1D1A18),
    surface3: Color(0xFF26221F),
    surface4: Color(0xFF322D29),
    border: Color(0x14FFF0E6),
    borderStrong: Color(0x26FFF0E6),
    text: Color(0xFFF4EDE8),
    text2: Color(0xFFA39B94),
    text3: Color(0xFF8C847D),
    accent: Color(0xFFFF8A3D),
    accentSolid: Color(0xFFFE711D),
    accent2: Color(0xFFFF4020),
    onAccent: Color(0xFF120A05),
    online: Color(0xFF57F287),
    success: Color(0xFF00BA7C),
    warning: Color(0xFFFFC040),
    danger: Color(0xFFF43F5E),
  );

  static const black = MercuryPalette(
    bg: Color(0xFF000000),
    surface1: Color(0xFF0A0908),
    surface2: Color(0xFF141211),
    surface3: Color(0xFF1D1A18),
    surface4: Color(0xFF26221F),
    border: Color(0x14FFF0E6),
    borderStrong: Color(0x26FFF0E6),
    text: Color(0xFFF4EDE8),
    text2: Color(0xFFA39B94),
    text3: Color(0xFF8C847D),
    accent: Color(0xFFFF8A3D),
    accentSolid: Color(0xFFFE711D),
    accent2: Color(0xFFFF4020),
    onAccent: Color(0xFF120A05),
    online: Color(0xFF57F287),
    success: Color(0xFF00BA7C),
    warning: Color(0xFFFFC040),
    danger: Color(0xFFF43F5E),
  );

  static const light = MercuryPalette(
    bg: Color(0xFFFBF8F5),
    surface1: Color(0xFFFFFFFF),
    surface2: Color(0xFFF5F0EB),
    surface3: Color(0xFFEBE4DD),
    surface4: Color(0xFFDDD4CB),
    border: Color(0x171A1511),
    borderStrong: Color(0x291A1511),
    text: Color(0xFF1A1511),
    text2: Color(0xFF6B625A),
    text3: Color(0xFF756B62),
    accent: Color(0xFFC2410C),
    accentSolid: Color(0xFFFE711D),
    accent2: Color(0xFFFF4020),
    onAccent: Color(0xFF120A05),
    online: Color(0xFF1F9D55),
    success: Color(0xFF00875A),
    warning: Color(0xFFB7791F),
    danger: Color(0xFFD12C4A),
  );

  @override
  MercuryPalette copyWith() => this;

  @override
  MercuryPalette lerp(ThemeExtension<MercuryPalette>? other, double t) =>
      t < 0.5 ? this : (other as MercuryPalette? ?? this);
}

extension MercuryContext on BuildContext {
  MercuryPalette get palette =>
      Theme.of(this).extension<MercuryPalette>() ?? MercuryPalette.dark;
}
