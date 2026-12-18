class Rank {
  final String tier;
  final String rank;
  final int lp;
  final int wins;
  final int losses;
  Rank({required this.tier, required this.rank, required this.lp, required this.wins, required this.losses});

  factory Rank.fromJson(Map<String, dynamic> j) => Rank(
        tier: j['tier'] ?? '',
        rank: j['rank'] ?? '',
        lp: (j['lp'] ?? 0) as int,
        wins: (j['wins'] ?? 0) as int,
        losses: (j['losses'] ?? 0) as int,
      );

  int get games => wins + losses;
  int get winRate => games == 0 ? 0 : (wins * 100 / games).round();
}

class Profile {
  final String puuid;
  final String gameName;
  final String tagLine;
  final int level;
  final int iconId;
  final Rank? solo;
  final Rank? flex;
  final String ddragon;
  Profile({
    required this.puuid,
    required this.gameName,
    required this.tagLine,
    required this.level,
    required this.iconId,
    this.solo,
    this.flex,
    required this.ddragon,
  });

  factory Profile.fromJson(Map<String, dynamic> j) => Profile(
        puuid: j['puuid'],
        gameName: j['gameName'] ?? '',
        tagLine: j['tagLine'] ?? '',
        level: (j['level'] ?? 0) as int,
        iconId: (j['iconId'] ?? 0) as int,
        solo: j['solo'] == null ? null : Rank.fromJson(Map<String, dynamic>.from(j['solo'])),
        flex: j['flex'] == null ? null : Rank.fromJson(Map<String, dynamic>.from(j['flex'])),
        ddragon: j['ddragon'] ?? '',
      );
}

class MatchSummary {
  final String id;
  final int queueId;
  final String queueName;
  final bool remake;
  final bool win;
  final String championKey;
  final String championName;
  final int kills, deaths, assists;
  final int cs;
  final double csPerMin;
  final int kp;
  final int damage;
  final int damagePerMin;
  final int gold;
  final int vision;
  final String position;
  final int durationSec;
  final int endTs;
  bool analyzed;

  MatchSummary({
    required this.id,
    required this.queueId,
    required this.queueName,
    required this.remake,
    required this.win,
    required this.championKey,
    required this.championName,
    required this.kills,
    required this.deaths,
    required this.assists,
    required this.cs,
    required this.csPerMin,
    required this.kp,
    required this.damage,
    required this.damagePerMin,
    required this.gold,
    required this.vision,
    required this.position,
    required this.durationSec,
    required this.endTs,
    required this.analyzed,
  });

  factory MatchSummary.fromJson(Map<String, dynamic> j) => MatchSummary(
        id: j['id'],
        queueId: (j['queueId'] ?? 0) as int,
        queueName: j['queueName'] ?? '',
        remake: j['remake'] == true,
        win: j['win'] == true,
        championKey: j['championKey'] ?? '',
        championName: j['championName'] ?? '',
        kills: (j['kills'] ?? 0) as int,
        deaths: (j['deaths'] ?? 0) as int,
        assists: (j['assists'] ?? 0) as int,
        cs: (j['cs'] ?? 0) as int,
        csPerMin: ((j['csPerMin'] ?? 0) as num).toDouble(),
        kp: (j['kp'] ?? 0) as int,
        damage: (j['damage'] ?? 0) as int,
        damagePerMin: (j['damagePerMin'] ?? 0) as int,
        gold: (j['gold'] ?? 0) as int,
        vision: (j['vision'] ?? 0) as int,
        position: j['position'] ?? '',
        durationSec: (j['durationSec'] ?? 0) as int,
        endTs: (j['endTs'] ?? 0) as int,
        analyzed: j['analyzed'] == true,
      );

  String get kda => deaths == 0 ? 'Perfect' : ((kills + assists) / deaths).toStringAsFixed(2);
  String get duration => '${durationSec ~/ 60}분 ${(durationSec % 60).toString().padLeft(2, '0')}초';
  bool get canAnalyze => !win && !remake;

  String get ago {
    final d = DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(endTs));
    if (d.inMinutes < 60) return '${d.inMinutes.clamp(1, 59)}분 전';
    if (d.inHours < 24) return '${d.inHours}시간 전';
    return '${d.inDays}일 전';
  }
}

class MatchDetail {
  final MatchSummary s;
  final int ourKills, ourGold, theirKills, theirGold;
  final List<int> goldDiff;
  MatchDetail({
    required this.s,
    required this.ourKills,
    required this.ourGold,
    required this.theirKills,
    required this.theirGold,
    required this.goldDiff,
  });

  factory MatchDetail.fromJson(Map<String, dynamic> j) => MatchDetail(
        s: MatchSummary.fromJson(j),
        ourKills: (j['ours']?['kills'] ?? 0) as int,
        ourGold: (j['ours']?['gold'] ?? 0) as int,
        theirKills: (j['theirs']?['kills'] ?? 0) as int,
        theirGold: (j['theirs']?['gold'] ?? 0) as int,
        goldDiff: ((j['goldDiff'] ?? []) as List).map((e) => (e as num).toInt()).toList(),
      );
}

class Tip {
  final String title;
  final String detail;
  Tip(this.title, this.detail);
}

class Report {
  final String matchId;
  final String headline;
  final String summary;
  final List<Tip> tips;
  final List<String> good;
  final bool cached;
  Report({
    required this.matchId,
    required this.headline,
    required this.summary,
    required this.tips,
    required this.good,
    this.cached = false,
  });

  factory Report.fromJson(Map<String, dynamic> j) => Report(
        matchId: j['matchId'] ?? '',
        headline: j['headline'] ?? '',
        summary: j['summary'] ?? '',
        tips: ((j['tips'] ?? []) as List).map((t) => Tip(t['title'] ?? '', t['detail'] ?? '')).toList(),
        good: ((j['good'] ?? []) as List).map((g) => g.toString()).toList(),
        cached: j['cached'] == true,
      );
}

class Usage {
  final int used;
  final int limit;
  Usage(this.used, this.limit);
  int get remaining => (limit - used).clamp(0, limit);
  factory Usage.fromJson(Map<String, dynamic> j) => Usage((j['used'] ?? 0) as int, (j['limit'] ?? 3) as int);
}

class ApiError implements Exception {
  final String message;
  final String code;
  ApiError(this.message, [this.code = '']);
  @override
  String toString() => message;
}
