import 'package:flutter/material.dart';

import '../api.dart';
import '../config.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'match_detail_screen.dart';
import 'report_screen.dart';
import 'shell.dart';

/// 2. 홈 · 내 프로필
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _solo = true;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final p = app.profile;
        if (p == null) {
          if (app.error != null) return ErrorView(app.error!, onRetry: () => app.load(force: true));
          return const Center(child: CircularProgressIndicator(color: C.gold, strokeWidth: 2));
        }
        return RefreshIndicator(
          color: C.gold,
          backgroundColor: C.line1,
          onRefresh: () => app.load(force: true),
          child: ListView(
            padding: EdgeInsets.zero,
            children: [
              SizedBox(height: MediaQuery.of(context).padding.top + 16),
              _header(p),
              _rankBlock(_solo ? p.solo : p.flex),
              if (app.lastLossToAnalyze != null) _coachCard(app.lastLossToAnalyze!),
              const SectionLabel('최근 10판'),
              _recentBars(),
              _avgRow(),
              const SectionLabel('많이 한 챔피언 (최근 20판)'),
              ..._champs(),
              const SizedBox(height: 32),
            ],
          ),
        );
      },
    );
  }

  Widget _header(Profile p) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Row(children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Image.network(Api.profileIcon(p.iconId),
                width: 52, height: 52, errorBuilder: (_, __, ___) => Container(width: 52, height: 52, color: C.line3)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text.rich(TextSpan(children: [
                TextSpan(text: p.gameName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
                TextSpan(text: '  #${p.tagLine}', style: const TextStyle(fontSize: 14, color: C.muted)),
              ])),
              const SizedBox(height: 2),
              Text('레벨 ${p.level}${demoMode ? '  ·  체험용 샘플' : ''}', style: const TextStyle(color: C.sub, fontSize: 13)),
            ]),
          ),
        ]),
      );

  Widget _rankBlock(Rank? r) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            _tab('솔로랭크', _solo, () => setState(() => _solo = true)),
            const SizedBox(width: 20),
            _tab('자유랭크', !_solo, () => setState(() => _solo = false)),
          ]),
          const SizedBox(height: 18),
          if (r == null)
            const Text('배치 전이에요', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: C.sub))
          else ...[
            Text('${tierKo[r.tier] ?? r.tier} ${r.rank}'.trim(),
                style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w700, color: C.gold)),
            const SizedBox(height: 6),
            Text('${r.lp} LP   ·   ${r.wins}승 ${r.losses}패   ·   승률 ${r.winRate}%',
                style: const TextStyle(color: C.sub, fontSize: 14)),
          ],
        ]),
      );

  Widget _tab(String t, bool on, VoidCallback tap) => GestureDetector(
        onTap: tap,
        child: Container(
          padding: const EdgeInsets.only(bottom: 6),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: on ? C.text : Colors.transparent, width: 2))),
          child: Text(t,
              style: TextStyle(color: on ? C.text : C.muted, fontSize: 14, fontWeight: on ? FontWeight.w600 : FontWeight.w400)),
        ),
      );

  Widget _coachCard(MatchSummary m) {
    final left = app.usage.remaining;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportScreen(match: m))),
        child: Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: C.line1,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: C.gold.withOpacity(.35)),
          ),
          child: Row(children: [
            ChampIcon(m.championKey, size: 44),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('방금 진 판, 분석해볼까요?', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text('${m.championName} ${m.kills}/${m.deaths}/${m.assists} · 오늘 AI 분석 $left회 남음',
                    style: const TextStyle(color: C.sub, fontSize: 12.5)),
              ]),
            ),
            const Icon(Icons.chevron_right, color: C.gold),
          ]),
        ),
      ),
    );
  }

  Widget _recentBars() {
    final ten = app.played.take(10).toList();
    if (ten.isEmpty) return const Padding(padding: EdgeInsets.all(20), child: Text('최근 경기가 없어요', style: TextStyle(color: C.sub)));
    final w = ten.where((m) => m.win).length;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('$w승 ${ten.length - w}패', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
        const SizedBox(height: 12),
        Row(children: [
          for (final m in ten.reversed)
            Expanded(
              child: GestureDetector(
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => MatchDetailScreen(match: m))),
                child: Container(
                  margin: const EdgeInsets.symmetric(horizontal: 2),
                  height: 28,
                  decoration: BoxDecoration(color: m.win ? C.win : C.loss, borderRadius: BorderRadius.circular(4)),
                ),
              ),
            ),
        ]),
        const SizedBox(height: 6),
        const Row(children: [
          Text('예전', style: TextStyle(color: C.muted, fontSize: 11)),
          Spacer(),
          Text('최근', style: TextStyle(color: C.muted, fontSize: 11)),
        ]),
      ]),
    );
  }

  Widget _avgRow() {
    if (app.played.isEmpty) return const SizedBox.shrink();
    final deaths = app.avgOf((m) => m.deaths);
    final ka = app.avgOf((m) => m.kills + m.assists);
    final kda = deaths == 0 ? 'Perfect' : (ka / deaths).toStringAsFixed(2);
    Widget cell(String label, String v) => Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(v, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(label, style: const TextStyle(color: C.muted, fontSize: 12)),
          ]),
        );
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 22, 20, 0),
      child: Row(children: [
        cell('평균 KDA', kda),
        cell('킬 관여', '${app.avgOf((m) => m.kp).round()}%'),
        cell('분당 CS', app.avgOf((m) => m.csPerMin).toStringAsFixed(1)),
      ]),
    );
  }

  List<Widget> _champs() {
    final map = <String, List<MatchSummary>>{};
    for (final m in app.played) {
      map.putIfAbsent(m.championKey, () => []).add(m);
    }
    final list = map.values.toList()..sort((a, b) => b.length.compareTo(a.length));
    if (list.isEmpty) return [];
    return [
      for (final g in list.take(3)) ...[
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          child: Row(children: [
            ChampIcon(g.first.championKey, size: 38),
            const SizedBox(width: 12),
            Expanded(child: Text(g.first.championName, style: const TextStyle(fontSize: 15))),
            Text('${g.length}판 · 승률 ${(g.where((m) => m.win).length * 100 / g.length).round()}%',
                style: const TextStyle(color: C.sub, fontSize: 13)),
          ]),
        ),
        const Hairline(indent: 20),
      ],
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
        child: GestureDetector(
          onTap: () => Shell.goTab(context, 1),
          child: const Text('전체 전적 보기 →', style: TextStyle(color: C.gold, fontSize: 14)),
        ),
      ),
    ];
  }
}
