import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'config.dart';
import 'demo.dart';
import 'models.dart';
import 'store.dart';

/// 앱은 우리 서버만 부른다. 라이엇 키와 AI 키는 서버에만 있다.
class Api {
  static String ddragon = '15.1.1';

  static Future<dynamic> _get(String path, Map<String, String> q) async {
    final uri = Uri.parse('$apiBase$path').replace(queryParameters: q);
    return _handle(() => http.get(uri));
  }

  static Future<dynamic> _post(String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('$apiBase$path');
    return _handle(() => http.post(uri, headers: {'Content-Type': 'application/json'}, body: jsonEncode(body)));
  }

  static Future<dynamic> _handle(Future<http.Response> Function() call) async {
    http.Response r;
    try {
      r = await call().timeout(const Duration(seconds: 60));
    } on TimeoutException {
      throw ApiError('응답이 늦어요. 잠시 뒤에 다시 시도해 주세요.', 'TIMEOUT');
    } catch (_) {
      throw ApiError('인터넷 연결을 확인해 주세요.', 'NETWORK');
    }
    dynamic j;
    try {
      j = jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {
      throw ApiError('서버 응답이 이상해요. 잠시 뒤에 다시 시도해 주세요.', 'SERVER');
    }
    if (r.statusCode != 200) {
      throw ApiError((j is Map ? j['error'] : null) ?? '오류가 났어요.', (j is Map ? j['code'] : null) ?? '');
    }
    if (j is Map && j['ddragon'] is String && (j['ddragon'] as String).isNotEmpty) ddragon = j['ddragon'];
    return j;
  }

  static String champIcon(String key) => 'https://ddragon.leagueoflegends.com/cdn/$ddragon/img/champion/$key.png';
  static String profileIcon(int id) => 'https://ddragon.leagueoflegends.com/cdn/$ddragon/img/profileicon/$id.png';

  static Future<Profile> profile(String name, String tag) async {
    if (demoMode) return Demo.profile(name, tag);
    return Profile.fromJson(Map<String, dynamic>.from(await _get('/api/profile', {'name': name, 'tag': tag})));
  }

  /// queue: '' 전체, '420' 솔랭, '440' 자랭
  static Future<List<MatchSummary>> matches(String puuid, {int start = 0, int count = 10, String queue = ''}) async {
    if (demoMode) return Demo.matches(start: start, count: count, queue: queue);
    final q = {'puuid': puuid, 'start': '$start', 'count': '$count'};
    if (queue.isNotEmpty) q['queue'] = queue;
    final j = await _get('/api/matches', q);
    return ((j['matches'] ?? []) as List).map((m) => MatchSummary.fromJson(Map<String, dynamic>.from(m))).toList();
  }

  static Future<MatchDetail> match(String id, String puuid) async {
    if (demoMode) return Demo.detail(id);
    return MatchDetail.fromJson(Map<String, dynamic>.from(await _get('/api/match', {'id': id, 'puuid': puuid})));
  }

  static Future<Usage> usage() async {
    if (demoMode) return Demo.usage();
    return Usage.fromJson(Map<String, dynamic>.from(await _get('/api/usage', {'device': Store.device})));
  }

  static Future<Report> savedReport(String id, String puuid) async {
    if (demoMode) return Demo.savedReport(id);
    return Report.fromJson(Map<String, dynamic>.from(await _get('/api/report', {'id': id, 'puuid': puuid})));
  }

  /// 성공했을 때만 서버가 횟수를 차감한다. 이미 만든 리포트는 횟수를 쓰지 않는다.
  static Future<(Report, Usage)> analyze(String matchId, String puuid) async {
    if (demoMode) return Demo.analyze(matchId);
    final j = Map<String, dynamic>.from(await _post('/api/analyze', {
      'matchId': matchId,
      'puuid': puuid,
      'device': Store.device,
      'tone': Store.tone,
    }));
    return (Report.fromJson(j), Usage.fromJson(Map<String, dynamic>.from(j['usage'] ?? {})));
  }

  static Future<void> deleteMyData(String puuid) async {
    if (demoMode) return;
    await _post('/api/delete', {'puuid': puuid, 'device': Store.device});
  }
}
