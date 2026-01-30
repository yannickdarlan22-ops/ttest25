import 'package:flutter/material.dart';

class AppFonts {
  static const String family = 'Inter';

  // Correspond à tes styles h1, h2, h3 dans theme.css
  static const TextStyle h1 = TextStyle(
    fontFamily: family,
    fontSize: 24,
    fontWeight: FontWeight.w500,
  );

  static const TextStyle body = TextStyle(
    fontFamily: family,
    fontSize: 16,
    fontWeight: FontWeight.w400,
  );
}