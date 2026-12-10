import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'theme/theme.dart';
import 'theme/tokens.dart';

class MercuryApp extends ConsumerWidget {
  const MercuryApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'Mercury',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(MercuryPalette.light, Brightness.light),
      darkTheme: buildTheme(MercuryPalette.dark, Brightness.dark),
      themeMode: ThemeMode.dark,
      home: const Scaffold(body: Center(child: Text('Mercury'))),
    );
  }
}
