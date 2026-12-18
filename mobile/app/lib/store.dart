import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

/// 기기에만 저장하는 값들 (회원가입 없음)
class Store {
  static late SharedPreferences _p;

  static Future<void> init() async {
    _p = await SharedPreferences.getInstance();
    if ((_p.getString('device') ?? '').isEmpty) {
      final r = Random.secure();
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      final id = List.generate(32, (_) => chars[r.nextInt(chars.length)]).join();
      await _p.setString('device', id);
    }
  }

  static String get device => _p.getString('device')!;

  static String? get puuid => _p.getString('puuid');
  static String get gameName => _p.getString('gameName') ?? '';
  static String get tagLine => _p.getString('tagLine') ?? '';
  static bool get hasUser => (puuid ?? '').isNotEmpty;

  static Future<void> setUser(String puuid, String gameName, String tagLine) async {
    await _p.setString('puuid', puuid);
    await _p.setString('gameName', gameName);
    await _p.setString('tagLine', tagLine);
    final recent = recentSearches.where((e) => e != '$gameName#$tagLine').toList();
    recent.insert(0, '$gameName#$tagLine');
    await _p.setStringList('recent', recent.take(5).toList());
  }

  static Future<void> clearUser() async {
    await _p.remove('puuid');
    await _p.remove('gameName');
    await _p.remove('tagLine');
  }

  static List<String> get recentSearches => _p.getStringList('recent') ?? [];
  static Future<void> clearRecent() => _p.remove('recent');

  /// 'soft' 또는 'direct'
  static String get tone => _p.getString('tone') ?? 'soft';
  static Future<void> setTone(String v) => _p.setString('tone', v);
}
