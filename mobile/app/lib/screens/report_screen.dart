import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

/// 5. AI 패배 리포트
/// - 직접 눌러야 분석 시작 (자동 분석 없음)
/// - 하루 3회, 한국 시간 0시에 초기화 (서버가 셈)
/// - 한 번 만든 리포트는 저장돼서 다시 봐도 횟수 안 씀
class ReportScreen extends StatefulWidget {
  final MatchSummary match;
  const ReportScreen({super.key, required this.match});
  @override
  State<ReportScreen> createState() => _ReportScreenState();
}

enum _View { loading, confirm, analyzing, report, limit, error }

class _ReportScreenState extends State<ReportScreen> {
  _View _v = _View.loading;
  Report? _r;
  String _err = '';
  int? _open = 0;
  bool? _liked;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    final m = widget.match;
    if (m.analyzed) {
      try {
        _r = await Api.savedReport(m.id, app.puuid);
        if (mounted) setState(() => _v = _View.report);
        return;
      } catch (_) {
        // 저장본을 못 찾으면 분석 화면으로
      }
    }
    await app.refreshUsage();
    if (!mounted) return;
    setState(() => _v = app.usage.remaining > 0 ? _View.confirm : _View.limit);
  }

  Future<void> _analyze() async {
    setState(() => _v = _View.analyzing);
    try {
      final (r, u) = await Api.analyze(widget.match.id, app.puuid);
      _r = r;
      app.setUsage(u);
      widget.match.analyzed = true;
      app.markAnalyzed(widget.match.id);
      if (mounted) setState(() => _v = _View.report);
    } on ApiError catch (e) {
      if (!mounted) return;
      if (e.code == 'LIMIT') {
        await app.refreshUsage();
        setState(() => _v = _View.limit);
      } else {
        setState(() {
          _err = e.message;
          _v = _View.error;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('AI 패배 리포트')),
      body: switch (_v) {
        _View.loading => const Center(child: CircularProgressIndicator(color: C.gold, strokeWidth: 2)),
        _View.confirm => _confirm(),
        _View.analyzing => _analyzing(),
        _View.report => _report(),
        _View.limit => _limit(),
        _View.error => ErrorView(_err, onRetry: _start),
      },
    );
  }

  Widget _matchLine() {
    final m = widget.match;
    return Row(children: [
      ChampIcon(m.championKey, size: 44),
      const SizedBox(width: 12),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${m.championName}  ${m.kills} / ${m.deaths} / ${m.assists}',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text('패배 · ${m.queueName} · ${m.ago}', style: const TextStyle(color: C.loss, fontSize: 12.5)),
        ]),
      ),
    ]);
  }

  Widget _confirm() {
    final left = app.usage.remaining;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _matchLine(),
        const SizedBox(height: 36),
        const Text('이 판을 AI가 돌아볼게요', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        const Text('내 플레이만 봐요. 팀원이나 상대는 평가하지 않아요.\n왜 졌는지, 다음 판에 바꿀 3가지, 잘한 점을 알려드려요.',
            style: TextStyle(color: C.sub, fontSize: 14.5, height: 1.6)),
        const SizedBox(height: 28),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: C.line1, borderRadius: BorderRadius.circular(12)),
          child: Row(children: [
            const Icon(Icons.auto_awesome, color: C.gold, size: 18),
            const SizedBox(width: 10),
            Expanded(
                child: Text('오늘 남은 분석 $left회 · 매일 0시에 3회로 채워져요',
                    style: const TextStyle(color: C.sub, fontSize: 13))),
          ]),
        ),
        const Spacer(),
        PrimaryButton(label: '분석하기', sub: '1회 사용 · 실패하면 차감 안 돼요', onTap: _analyze),
      ]),
    );
  }

  Widget _analyzing() => const Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          SizedBox(width: 28, height: 28, child: CircularProgressIndicator(color: C.gold, strokeWidth: 2)),
          SizedBox(height: 18),
          Text('경기 흐름을 살펴보는 중이에요', style: TextStyle(color: C.sub)),
        ]),
      );

  Widget _limit() => Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _matchLine(),
          const SizedBox(height: 48),
          const Text('오늘 분석 3회를 다 썼어요', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          const Text('내일 0시에 다시 채워져요.\n이미 만든 리포트는 전적에서 언제든 다시 볼 수 있어요.',
              style: TextStyle(color: C.sub, fontSize: 14.5, height: 1.6)),
          const Spacer(),
          PrimaryButton(label: '확인', onTap: () => Navigator.of(context).pop()),
        ]),
      );

  Widget _report() {
    final r = _r!;
    return ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 32), children: [
      _matchLine(),
      const SizedBox(height: 28),
      if (r.headline.isNotEmpty)
        Text(r.headline, style: const TextStyle(color: C.gold, fontSize: 20, fontWeight: FontWeight.w700)),
      const SizedBox(height: 10),
      Text(r.summary, style: const TextStyle(fontSize: 15, height: 1.7)),
      const SizedBox(height: 28),
      const Text('다음 판에 바꿀 3가지', style: TextStyle(color: C.sub, fontSize: 13, fontWeight: FontWeight.w600)),
      const SizedBox(height: 8),
      for (var i = 0; i < r.tips.length; i++) _tip(i, r.tips[i]),
      if (r.good.isNotEmpty) ...[
        const SizedBox(height: 28),
        const Text('잘한 점', style: TextStyle(color: C.sub, fontSize: 13, fontWeight: FontWeight.w600)),
        const SizedBox(height: 10),
        for (final g in r.good)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Padding(padding: EdgeInsets.only(top: 3), child: Icon(Icons.check, size: 16, color: C.win)),
              const SizedBox(width: 10),
              Expanded(child: Text(g, style: const TextStyle(fontSize: 14.5, height: 1.6))),
            ]),
          ),
      ],
      const SizedBox(height: 32),
      const Hairline(),
      const SizedBox(height: 16),
      Row(children: [
        const Expanded(child: Text('이 리포트가 도움이 됐나요?', style: TextStyle(color: C.sub, fontSize: 13))),
        IconButton(
          onPressed: () => _feedback(true),
          icon: Icon(_liked == true ? Icons.thumb_up : Icons.thumb_up_outlined, size: 20, color: C.sub),
        ),
        IconButton(
          onPressed: () => _feedback(false),
          icon: Icon(_liked == false ? Icons.thumb_down : Icons.thumb_down_outlined, size: 20, color: C.sub),
        ),
      ]),
      const SizedBox(height: 8),
      const Text('AI가 만든 내용이라 틀릴 수 있어요. 참고용으로 봐 주세요.',
          style: TextStyle(color: C.muted, fontSize: 11.5)),
    ]);
  }

  void _feedback(bool like) {
    setState(() => _liked = like);
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('의견 고마워요')));
  }

  Widget _tip(int i, Tip t) {
    final open = _open == i;
    return Column(children: [
      InkWell(
        onTap: () => setState(() => _open = open ? null : i),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text('${i + 1}', style: const TextStyle(color: C.gold, fontSize: 15, fontWeight: FontWeight.w700)),
              const SizedBox(width: 14),
              Expanded(child: Text(t.title, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w600))),
              Icon(open ? Icons.expand_less : Icons.expand_more, color: C.muted),
            ]),
            if (open)
              Padding(
                padding: const EdgeInsets.only(left: 26, top: 8),
                child: Text(t.detail, style: const TextStyle(color: C.sub, fontSize: 14, height: 1.6)),
              ),
          ]),
        ),
      ),
      const Hairline(),
    ]);
  }
}
