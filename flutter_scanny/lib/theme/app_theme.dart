import 'package:flutter/material.dart';

// On garde les noms de variables du CSS pour s'y retrouver
class AppTheme {
  static const Color primary = Color(0xFF030213);
  static const Color background = Color(0xFFFFFFFF);
  static const Color muted = Color(0xFFECECF0);
  static const Color destructive = Color(0xFFD4183D);
  static const Color border = Color(0x1A000000); 

  static ThemeData lightTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    scaffoldBackgroundColor: background,
    colorScheme: const ColorScheme.light(
      primary: primary,
      surface: background,
      error: destructive,
    ),
  );

  static ThemeData darkTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    // Les valeurs dark oklch converties arriveront ici
  );
}