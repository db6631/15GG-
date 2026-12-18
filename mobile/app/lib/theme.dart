import 'package:flutter/material.dart';

/// 시안 2차 색 (어두운 바탕 + 금색 포인트)
class C {
  static const bg = Color(0xFF0A0A0C);
  static const gold = Color(0xFFC8A97E);
  static const text = Color(0xFFF2F2F4);
  static const sub = Color(0xFF9A9AA3);
  static const muted = Color(0xFF7E7E88);
  static const line1 = Color(0xFF16161A);
  static const line2 = Color(0xFF1C1C21);
  static const line3 = Color(0xFF24242A);
  static const win = Color(0xFF8FA8FF);
  static const loss = Color(0xFFE39A80);
}

ThemeData buildTheme() {
  final base = ThemeData.dark(useMaterial3: true);
  return base.copyWith(
    scaffoldBackgroundColor: C.bg,
    colorScheme: base.colorScheme.copyWith(primary: C.gold, surface: C.bg, onSurface: C.text),
    appBarTheme: const AppBarTheme(
      backgroundColor: C.bg,
      foregroundColor: C.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(color: C.text, fontSize: 17, fontWeight: FontWeight.w600),
    ),
    dividerColor: C.line2,
    textTheme: base.textTheme.apply(bodyColor: C.text, displayColor: C.text),
    snackBarTheme: const SnackBarThemeData(backgroundColor: C.line3, contentTextStyle: TextStyle(color: C.text)),
  );
}

const tierKo = {
  'IRON': '아이언', 'BRONZE': '브론즈', 'SILVER': '실버', 'GOLD': '골드', 'PLATINUM': '플래티넘',
  'EMERALD': '에메랄드', 'DIAMOND': '다이아몬드', 'MASTER': '마스터', 'GRANDMASTER': '그랜드마스터', 'CHALLENGER': '챌린저',
};
