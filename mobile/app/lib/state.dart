import 'package:flutter/foundation.dart';

import 'api.dart';
import 'models.dart';
import 'store.dart';

/// 앱 전체에서 같이 쓰는 데이터 (프로필, 최근 20판, AI 남은 횟수)
class AppState extends ChangeNotifier {
  Profile? profile;
  List<MatchSummary> recent = [];
  Usage usage = Usage(0, 3);
  bool loading = false;
  String? error;

  String get puuid => profile?.puuid ?? Store.puuid ?? '';

  Future<void> load({bool force = false}) async {
    if (loading) return;
    if (!force && profile != null) return;
    loading = true;
    error = null;
    notifyListeners();
    try {
      profile = await Api.profile(Store.gameName, Store.tagLine);
      final first = await Api.matches(profile!.puuid, count: 10);
      final second = await Api.matches(profile!.puuid, start: 10, count: 10);
      recent = [...first, ...second];
      usage = await Api.usage();
    } catch (e) {
      error = e.toString();
    }
    loading = false;
    notifyListeners();
  }

  Future<void> refreshUsage() async {
    try {
      usage = await Api.usage();
      notifyListeners();
    } catch (_) {}
  }

  void setUsage(Usage u) {
    usage = u;
    notifyListeners();
  }

  void markAnalyzed(String matchId) {
    for (final m in recent) {
      if (m.id == matchId) m.analyzed = true;
    }
    notifyListeners();
  }

  void reset() {
    profile = null;
    recent = [];
    error = null;
    notifyListeners();
  }

  List<MatchSummary> get played => recent.where((m) => !m.remake).toList();

  /// 최근 판 평균 (상세 화면 비교용)
  double avgOf(num Function(MatchSummary) f) {
    final p = played;
    if (p.isEmpty) return 0;
    return p.map(f).reduce((a, b) => a + b) / p.length;
  }

  MatchSummary? get lastLossToAnalyze {
    for (final m in played.take(5)) {
      if (m.canAnalyze && !m.analyzed) return m;
    }
    return null;
  }
}

final app = AppState();
