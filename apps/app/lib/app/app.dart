import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'router/app_router.dart';
import 'theme/app_theme.dart';

class NesApp extends ConsumerWidget {
  const NesApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    final theme = buildAppTheme();
    return MaterialApp.router(
      title: 'NES Simulator',
      theme: theme,
      darkTheme: theme,
      themeMode: ThemeMode.dark,
      routerConfig: router,
      builder: (context, child) {
        return Material(type: MaterialType.transparency, child: child ?? const SizedBox.shrink());
      },
    );
  }
}
