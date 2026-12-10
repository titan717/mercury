import 'package:material_ui/material_ui.dart';

import 'tokens.dart';

const kFontBody = 'PlusJakartaSans';
const kFontDisplay = 'BricolageGrotesque';
const kFontMono = 'JetBrainsMono';

enum AppThemeMode { dark, black, light, system }

ThemeData buildTheme(MercuryPalette p, Brightness b) {
  final scheme = ColorScheme(
    brightness: b,
    primary: p.accentSolid,
    onPrimary: p.onAccent,
    secondary: p.accent,
    onSecondary: p.onAccent,
    error: p.danger,
    onError: Colors.white,
    surface: p.surface1,
    onSurface: p.text,
    surfaceContainerLowest: p.bg,
    surfaceContainerLow: p.surface1,
    surfaceContainer: p.surface2,
    surfaceContainerHigh: p.surface3,
    surfaceContainerHighest: p.surface4,
    onSurfaceVariant: p.text2,
    outline: p.borderStrong,
    outlineVariant: p.border,
  );

  // Type scale 12/14/15/16/20/28/40 from the web tokens.
  final text = TextTheme(
    displayLarge: TextStyle(
      fontFamily: kFontDisplay,
      fontSize: 40,
      fontWeight: FontWeight.w700,
      color: p.text,
      height: 1.1,
    ),
    headlineMedium: TextStyle(
      fontFamily: kFontDisplay,
      fontSize: 28,
      fontWeight: FontWeight.w700,
      color: p.text,
      height: 1.15,
    ),
    titleLarge: TextStyle(
      fontFamily: kFontDisplay,
      fontSize: 20,
      fontWeight: FontWeight.w600,
      color: p.text,
    ),
    titleMedium: TextStyle(
      fontSize: 16,
      fontWeight: FontWeight.w600,
      color: p.text,
    ),
    titleSmall: TextStyle(
      fontSize: 14,
      fontWeight: FontWeight.w600,
      color: p.text,
    ),
    bodyLarge: TextStyle(fontSize: 16, color: p.text, height: 1.45),
    bodyMedium: TextStyle(fontSize: 15, color: p.text, height: 1.45),
    bodySmall: TextStyle(fontSize: 12, color: p.text2, height: 1.4),
    labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
    labelMedium: TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
    labelSmall: TextStyle(fontFamily: kFontMono, fontSize: 11, color: p.text3),
  );

  final rounded = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(Radii.md),
  );

  return ThemeData(
    useMaterial3: true,
    brightness: b,
    colorScheme: scheme,
    fontFamily: kFontBody,
    textTheme: text,
    scaffoldBackgroundColor: p.bg,
    canvasColor: p.bg,
    dividerColor: p.border,
    extensions: [p],
    splashFactory: InkSparkle.splashFactory,
    visualDensity: VisualDensity.standard,
    appBarTheme: AppBarTheme(
      backgroundColor: p.bg,
      foregroundColor: p.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge,
    ),
    dividerTheme: DividerThemeData(color: p.border, thickness: 1, space: 1),
    cardTheme: CardThemeData(
      color: p.surface1,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.lg),
        side: BorderSide(color: p.border),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: p.accentSolid,
        foregroundColor: p.onAccent,
        minimumSize: const Size(64, 48),
        padding: const EdgeInsets.symmetric(horizontal: Space.s5),
        shape: const StadiumBorder(),
        textStyle: text.labelLarge,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: p.text,
        minimumSize: const Size(64, 48),
        side: BorderSide(color: p.borderStrong),
        shape: const StadiumBorder(),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: p.accent),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: p.surface2,
      contentPadding: const EdgeInsets.symmetric(
        horizontal: Space.s4,
        vertical: Space.s3,
      ),
      hintStyle: TextStyle(color: p.text3),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        borderSide: BorderSide(color: p.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        borderSide: BorderSide(color: p.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        borderSide: BorderSide(color: p.accent, width: 1.5),
      ),
    ),
    listTileTheme: ListTileThemeData(
      iconColor: p.text2,
      textColor: p.text,
      shape: rounded,
      contentPadding: const EdgeInsets.symmetric(horizontal: Space.s4),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: p.surface1,
      indicatorColor: p.accentSolid.withValues(alpha: 0.18),
      height: Layout.bottomNav,
      labelTextStyle: WidgetStatePropertyAll(text.labelMedium),
    ),
    navigationRailTheme: NavigationRailThemeData(
      backgroundColor: p.bg,
      indicatorColor: p.accentSolid.withValues(alpha: 0.18),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: p.surface2,
      selectedColor: p.accentSolid.withValues(alpha: 0.2),
      side: BorderSide(color: p.border),
      shape: const StadiumBorder(),
      labelStyle: text.labelLarge?.copyWith(color: p.text),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: p.surface3,
      contentTextStyle: TextStyle(color: p.text),
      behavior: SnackBarBehavior.floating,
      shape: rounded,
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: p.surface1,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.xl),
      ),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: p.surface1,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(Radii.xl)),
      ),
    ),
    sliderTheme: SliderThemeData(
      activeTrackColor: p.accentSolid,
      thumbColor: p.accentSolid,
      inactiveTrackColor: p.surface3,
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected) ? p.onAccent : p.text2,
      ),
      trackColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected) ? p.accentSolid : p.surface3,
      ),
    ),
  );
}
