import 'package:flutter/material.dart';

ThemeData buildAppTheme() {
  const seed = Color(0xFFC2410C);
  const surface = Color(0xFF1A120E);
  final scheme = ColorScheme.fromSeed(
    seedColor: seed,
    brightness: Brightness.dark,
    surface: surface,
  );
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: scheme,
    scaffoldBackgroundColor: surface,
    appBarTheme: const AppBarTheme(
      backgroundColor: surface,
      foregroundColor: Color(0xFFF3EADF),
    ),
  );
}
