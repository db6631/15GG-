import 'dart:math';

import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'report_screen.dart';

/// 4. 경기 상세 (내 기록 + 내 평균 비교, 팀 골드 차이)
class MatchDetailScreen extends StatefulWidget {
  final MatchSummary match;
  const MatchDetailScreen({super.key, required this.match});
  @override
  State<MatchDetailScreen> createState() => _MatchDetailScreenState();
}

class _MatchDetailScreenState extends State<MatchDetailScreen> {
  MatchDetail? _d;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final d = await Api.match(widget.match.id, app.puuid);
      if (mounted) setState(() => _d = d);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.match;
    return Scaffold(
      appBar: AppBar(title: Text('${m.queueName} · ${m.ago}')),
      body: _d == null
          ? (_error != null
              ? ErrorView(_error!, onRetry: _load)
              : const Center(child: CircularProgressIndicator(color: C.gold, strokeWidth: 2)))
          : _body(_d!),
      bottomNavigationBar: _cta(m),
    );
  }

  Widget _body(MatchDetail d) {
    final s = d.s;
    return ListView(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
        child: Row(children: [
          ChampIcon(s.championKey, size: 56),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(s.remake ? '다시하기' : (s.win ? '승리' : '패배'),
                  style: TextStyle(
                      color: s.remake ? C.muted : (s.win ? C.win : C.loss), fontSize: 14, fontWeight: FontWeight.w600)),
              const SizedBox(height: 2),
              Text('${s.championName}  ${s.kills} / ${s.deaths} / ${s.assists}',
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text('${s.position.isEmpty ? '' : '${s.position} · '}${s.duration} · KDA ${s.kda}',
                  style: const TextStyle(color: C.sub, fontSize: 13)),
            ]),
          ),
        ]),
      ),
      const SectionLabel('내 평균과 비교'),
      _grid(s),
      const SectionLabel('팀 골드 차이'),
      _goldChart(d.goldDiff),
      const SectionLabel('팀 합계'),
      _teamRow('킬', d.ourKills, d.theirKills),
      _teamRow('골드', d.ourGold, d.theirGold),
      const SizedBox(height: 24),
    ]);
  }

  Widget _grid(MatchSummary s) {
    Widget cell(String label, String v, double now, double avg, {bool lowerBetter = false}) {
      final diff = now - avg;
      final better = lowerBetter ? diff < 0 : diff > 0;
      final same = avg == 0 || (diff.abs() / max(avg.abs(), 1)) < 0.05;
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: C.line1, borderRadius: BorderRadius.circular(12)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: const TextStyle(color: C.muted, fontSize: 12)),
          const SizedBox(height: 6),
          Text(v, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(same ? '평균과 비슷' : (better ? '평균보다 좋음' : '평균보다 낮음'),
              style: TextStyle(fontSize: 11.5, color: same ? C.muted : (better ? C.win : C.loss))),
        ]),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        childAspectRatio: 1.9,
        children: [
          cell('분당 CS', s.csPerMin.toStringAsFixed(1), s.csPerMin, app.avgOf((m) => m.csPerMin)),
          cell('킬 관여', '${s.kp}%', s.kp.toDouble(), app.avgOf((m) => m.kp)),
          cell('데스', '${s.deaths}', s.deaths.toDouble(), app.avgOf((m) => m.deaths), lowerBetter: true),
          cell('분당 딜', comma(s.damagePerMin), s.damagePerMin.toDouble(), app.avgOf((m) => m.damagePerMin)),
          cell('시야 점수', '${s.vision}', s.vision.toDouble(), app.avgOf((m) => m.vision)),
          cell('골드', comma(s.gold), s.gold.toDouble(), app.avgOf((m) => m.gold)),
        ],
      ),
    );
  }

  Widget _goldChart(List<int> diff) {
    if (diff.length < 2) {
      return const Padding(
          padding: EdgeInsets.symmetric(horizontal: 20),
          child: Text('골드 흐름 정보가 없어요', style: TextStyle(color: C.muted, fontSize: 13)));
    }
    final last = diff.last;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('끝날 때 ${last >= 0 ? '+' : ''}${comma(last.abs())}${last < 0 ? ' 뒤짐' : ' 앞섬'}',
            style: TextStyle(color: last >= 0 ? C.win : C.loss, fontSize: 13)),
        const SizedBox(height: 10),
        SizedBox(height: 120, width: double.infinity, child: CustomPaint(painter: _GoldPainter(diff))),
        const SizedBox(height: 6),
        Row(children: [
          const Text('0분', style: TextStyle(color: C.muted, fontSize: 11)),
          const Spacer(),
          Text('${diff.length - 1}분', style: const TextStyle(color: C.muted, fontSize: 11)),
        ]),
      ]),
    );
  }

  Widget _teamRow(String label, int ours, int theirs) {
    final total = max(1, ours + theirs);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
      child: Column(children: [
        Row(children: [
          Text(comma(ours), style: const TextStyle(color: C.win, fontWeight: FontWeight.w600)),
          const Spacer(),
          Text(label, style: const TextStyle(color: C.muted, fontSize: 12)),
          const Spacer(),
          Text(comma(theirs), style: const TextStyle(color: C.loss, fontWeight: FontWeight.w600)),
        ]),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(3),
          child: Row(children: [
            Expanded(flex: max(1, ours), child: Container(height: 6, color: C.win)),
            Expanded(flex: max(1, total - ours), child: Container(height: 6, color: C.loss)),
          ]),
        ),
      ]),
    );
  }

  Widget? _cta(MatchSummary m) {
    if (!m.canAnalyze && !m.analyzed) return null;
    final analyzed = m.analyzed;
    return ListenableBuilder(
      listenable: app,
      builder: (context, _) => Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: C.line2))),
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
        child: SafeArea(
          top: false,
          child: PrimaryButton(
            label: analyzed ? '저장된 AI 리포트 보기' : '이 판 AI 분석하기',
            sub: analyzed ? '횟수를 쓰지 않아요' : '1회 사용 · 오늘 ${app.usage.remaining}회 남음',
            onTap: () async {
              await Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportScreen(match: m)));
              if (mounted) setState(() {});
            },
          ),
        ),
      ),
    );
  }
}

class _GoldPainter extends CustomPainter {
  final List<int> d;
  _GoldPainter(this.d);

  @override
  void paint(Canvas canvas, Size size) {
    final maxAbs = d.map((e) => e.abs()).fold<int>(1000, max).toDouble();
    final mid = size.height / 2;
    final barW = size.width / d.length;
    canvas.drawLine(Offset(0, mid), Offset(size.width, mid), Paint()..color = C.line3);
    for (var i = 0; i < d.length; i++) {
      final h = (d[i] / maxAbs) * (mid - 4);
      final rect = Rect.fromLTRB(i * barW + 1, h >= 0 ? mid - h : mid, (i + 1) * barW - 1, h >= 0 ? mid : mid - h);
      canvas.drawRRect(RRect.fromRectAndRadius(rect, const Radius.circular(1.5)), Paint()..color = d[i] >= 0 ? C.win : C.loss);
    }
  }

  @override
  bool shouldRepaint(covariant _GoldPainter old) => old.d != d;
}
