import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'deep_links.dart';
import 'router.dart';
import 'theme/theme.dart';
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
    return MaterialApp.router(
      title: 'Mercury',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(MercuryPalette.light, Brightness.light),
      darkTheme: buildTheme(MercuryPalette.dark, Brightness.dark),
      themeMode: ThemeMode.dark,
      routerConfig: router,
    );
  }
}
