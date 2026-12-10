import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Appearance choice. "black" is the OLED dark palette.
enum AppTheme { system, light, dark, black }

class AppThemeController extends Notifier<AppTheme> {
  static const _key = 'ui.theme';

  @override
  AppTheme build() {
    _load();
    return AppTheme.dark;
  }

  Future<void> _load() async {
    final p = await SharedPreferences.getInstance();
    final v = p.getString(_key);
    final t = AppTheme.values.where((x) => x.name == v).firstOrNull;
    if (t != null && t != state) state = t;
  }

  Future<void> set(AppTheme t) async {
    state = t;
    final p = await SharedPreferences.getInstance();
    await p.setString(_key, t.name);
  }
}

final appThemeProvider = NotifierProvider<AppThemeController, AppTheme>(
  AppThemeController.new,
);

ThemeMode themeModeOf(AppTheme t) => switch (t) {
  AppTheme.system => ThemeMode.system,
  AppTheme.light => ThemeMode.light,
  AppTheme.dark || AppTheme.black => ThemeMode.dark,
};
