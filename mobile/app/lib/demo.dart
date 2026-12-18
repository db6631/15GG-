import 'models.dart';

/// 서버 주소 없이 빌드했을 때 쓰는 체험용 샘플 데이터 (실제 전적 아님)
class Demo {
  static int _used = 1;
  static final Set<String> _done = {'KR_DEMO_3'};

  static Future<Profile> profile(String name, String tag) async {
    await Future.delayed(const Duration(milliseconds: 500));
    return Profile(
      puuid: 'demo-puuid-000000000000000000000000000000000000',
      gameName: name.isEmpty ? '체험용' : name,
      tagLine: tag.isEmpty ? 'KR1' : tag,
      level: 312,
      iconId: 29,
      solo: Rank(tier: 'GOLD', rank: 'II', lp: 47, wins: 58, losses: 52),
      flex: Rank(tier: 'SILVER', rank: 'I', lp: 12, wins: 14, losses: 16),
      ddragon: '15.1.1',
    );
  }

  static const _champs = [
    ['Ahri', '아리'], ['Jinx', '징크스'], ['LeeSin', '리 신'], ['Thresh', '쓰레쉬'], ['Garen', '가렌'],
    ['Ezreal', '이즈리얼'], ['Yasuo', '야스오'], ['Lux', '럭스'], ['Vi', '바이'], ['Sylas', '사일러스'],
  ];
  static const _wins = [false, true, false, true, true, false, true, false, true, true];

  static MatchSummary _m(int i) {
    final c = _champs[i % _champs.length];
    final win = _wins[i % _wins.length];
    final id = 'KR_DEMO_$i';
    return MatchSummary(
      id: id,
      queueId: i % 4 == 3 ? 440 : 420,
      queueName: i % 4 == 3 ? '자유랭크' : '솔로랭크',
      remake: false,
      win: win,
      championKey: c[0],
      championName: c[1],
      kills: win ? 8 + i % 4 : 3 + i % 3,
      deaths: win ? 2 + i % 3 : 6 + i % 3,
      assists: 6 + i % 5,
      cs: 160 + i * 7,
      csPerMin: 5.8 + (i % 5) * 0.4,
      kp: 48 + (i * 3) % 20,
      damage: 18000 + i * 900,
      damagePerMin: 620 + i * 20,
      gold: 10500 + i * 300,
      vision: 18 + i,
      position: const ['미드', '원딜', '정글', '서폿', '탑'][i % 5],
      durationSec: 1500 + i * 47,
      endTs: DateTime.now().subtract(Duration(hours: i * 5 + 1)).millisecondsSinceEpoch,
      analyzed: _done.contains(id),
    );
  }

  static Future<List<MatchSummary>> matches({int start = 0, int count = 10, String queue = ''}) async {
    await Future.delayed(const Duration(milliseconds: 400));
    if (start >= 20) return [];
    final all = List.generate(20, _m);
    final f = queue.isEmpty ? all : all.where((m) => '${m.queueId}' == queue).toList();
    return f.skip(start).take(count).toList();
  }

  static Future<MatchDetail> detail(String id) async {
    await Future.delayed(const Duration(milliseconds: 300));
    final i = int.tryParse(id.split('_').last) ?? 0;
    final s = _m(i);
    final sign = s.win ? 1 : -1;
    return MatchDetail(
      s: s,
      ourKills: s.win ? 31 : 18,
      ourGold: s.win ? 61200 : 52800,
      theirKills: s.win ? 19 : 29,
      theirGold: s.win ? 54100 : 60300,
      goldDiff: List.generate(s.durationSec ~/ 60 + 1, (m) => sign * (m * m * 9 - (m < 10 ? 400 : 0))),
    );
  }

  static Future<Usage> usage() async => Usage(_used, 3);

  static Report _report(String id) => Report(
        matchId: id,
        headline: '중반 이후 혼자 있다가 잡힌 판',
        summary: '라인전은 평균보다 CS가 높았지만, 20분 이후 데스 4번이 모두 시야 없는 곳에서 나왔어요. 오브젝트 1분 전에 미리 자리 잡는 습관이 부족했어요.',
        tips: [
          Tip('오브젝트 1분 전 합류', '드래곤·바론 타이머 60초 전에 라인을 밀고 강가로 와 주세요. 늦게 합류하면 시야 없이 들어가게 돼요.'),
          Tip('사이드는 시야 먼저', '혼자 사이드를 밀 때는 와드 하나를 먼저 박고 미니맵에 적 4명이 안 보이면 물러나세요.'),
          Tip('귀환 타이밍 맞추기', '웨이브를 밀어 넣은 직후에 귀환하면 손해 없이 템을 살 수 있어요.'),
        ],
        good: ['라인전 CS가 최근 평균보다 분당 0.7개 높았어요.'],
        cached: _done.contains(id),
      );

  static Future<Report> savedReport(String id) async {
    if (!_done.contains(id)) throw ApiError('아직 분석하지 않은 경기예요.', 'NOT_FOUND');
    return _report(id);
  }

  static Future<(Report, Usage)> analyze(String id) async {
    await Future.delayed(const Duration(milliseconds: 1400));
    if (_done.contains(id)) return (_report(id), Usage(_used, 3));
    if (_used >= 3) throw ApiError('오늘 AI 분석 3회를 다 썼어요. 내일 0시에 다시 채워져요.', 'LIMIT');
    _used++;
    _done.add(id);
    return (_report(id), Usage(_used, 3));
  }
}
