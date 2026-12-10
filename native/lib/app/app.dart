import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../features/notifications/notification_service.dart';
import 'deep_links.dart';
import 'router.dart';
import 'theme/theme.dart';
import 'theme/theme_mode.dart';
import 'theme/tokens.dart';

class MercuryApp extends ConsumerStatefulWidget {
  const MercuryApp({super.key, this.enableDeepLinks = true});
  final bool enableDeepLinks;

  @override
  ConsumerState<MercuryApp> createState() => _MercuryAppState();
}

class _MercuryAppState extends ConsumerState<MercuryApp> {
  DeepLinks? _links;

  @override
  void initState() {
    super.initState();
    if (widget.enableDeepLinks) {
      _links = DeepLinks((loc) => ref.read(routerProvider).go(loc))..start();
      final n = ref.read(notificationServiceProvider);
      n.init().then(
        (_) => n.setOpenHandler((loc) => ref.read(routerProvider).go(loc)),
      );
    }
  }

  @override
  void dispose() {
    _links?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final theme = ref.watch(appThemeProvider);
    if (widget.enableDeepLinks) ref.watch(notificationBindingProvider);
    return MaterialApp.router(
      title: 'Mercury',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(MercuryPalette.light, Brightness.light),
      darkTheme: buildTheme(
        theme == AppTheme.black ? MercuryPalette.black : MercuryPalette.dark,
        Brightness.dark,
      ),
      themeMode: themeModeOf(theme),
      routerConfig: router,
    );
  }
}
