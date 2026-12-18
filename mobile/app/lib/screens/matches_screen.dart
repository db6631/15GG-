import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'match_detail_screen.dart';
import 'report_screen.dart';

/// 3. 전적 목록
class MatchesScreen extends StatefulWidget {
  const MatchesScreen({super.key});
  @override
  State<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends State<MatchesScreen> {
  String _queue = ''; // '' 전체, '420' 솔랭, '440' 자랭
  final List<MatchSummary> _list = [];
  bool _loading = false;
  bool _end = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    app.addListener(_onApp);
    _reload();
  }

  @override
  void dispose() {
    app.removeListener(_onApp);
    super.dispose();
  }

  void _onApp() {
    if (mounted) setState(() {});
  }

  Future<void> _reload() async {
    _list.clear();
    _end = false;
    await _more();
  }

  Future<void> _more() async {
    final puuid = app.puuid;
    if (_loading || _end || puuid.isEmpty) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final got = await Api.matches(puuid, start: _list.length, count: 10, queue: _queue);
      _list.addAll(got);
      if (got.length < 10) _end = true;
    } catch (e) {
      _error = e.toString();
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final u = app.usage;
    return Column(children: [
      SizedBox(height: MediaQuery.of(context).padding.top + 12),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Row(children: [
          const Text('전적', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          const Spacer(),
          const Icon(Icons.auto_awesome, size: 14, color: C.gold),
          const SizedBox(width: 6),
          Text('AI 분석 ${u.used} / ${u.limit}', style: const TextStyle(color: C.sub, fontSize: 13)),
        ]),
      ),
      const SizedBox(height: 16),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Row(children: [
          for (final f in const [('', '전체'), ('420', '솔로랭크'), ('440', '자유랭크')]) ...[
            GestureDetector(
              onTap: () {
                if (_queue == f.$1) return;
                setState(() => _queue = f.$1);
                _reload();
              },
              child: Pill(f.$2, color: _queue == f.$1 ? C.text : C.muted, filled: _queue == f.$1),
            ),
            const SizedBox(width: 8),
          ],
        ]),
      ),
      const SizedBox(height: 8),
      Expanded(
        child: RefreshIndicator(
          color: C.gold,
          backgroundColor: C.line1,
          onRefresh: _reload,
          child: NotificationListener<ScrollNotification>(
            onNotification: (n) {
              if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) _more();
              return false;
            },
            child: ListView.builder(
              physics: const AlwaysScrollableScrollPhysics(),
              itemCount: _list.length + 1,
              itemBuilder: (context, i) {
                if (i == _list.length) return _footer();
                return _row(_list[i]);
              },
            ),
          ),
        ),
      ),
    ]);
  }

  Widget _footer() {
    if (_error != null) return ErrorView(_error!, onRetry: _more);
    if (_loading) {
      return const Padding(
          padding: EdgeInsets.all(24),
          child: Center(child: CircularProgressIndicator(color: C.gold, strokeWidth: 2)));
    }
    return const Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, 32),
      child: Text('AI 분석은 진 판에서 직접 눌러야 시작돼요. 한 번 만든 리포트는 다시 봐도 횟수를 쓰지 않아요.',
          style: TextStyle(color: C.muted, fontSize: 12, height: 1.5)),
    );
  }

  Widget _row(MatchSummary m) {
    // 목록의 분석 여부는 앱 상태와 맞춘다
    final analyzed = m.analyzed || app.recent.any((r) => r.id == m.id && r.analyzed);
    Widget? action;
    if (analyzed) {
      action = const Pill('리포트');
    } else if (m.canAnalyze) {
      action = const Pill('분석하기', color: C.loss);
    }
    return Column(children: [
      InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => MatchDetailScreen(match: m))),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 14),
          child: Row(children: [
            WinLossTag(m.win, remake: m.remake),
            const SizedBox(width: 12),
            ChampIcon(m.championKey, size: 44),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${m.kills} / ${m.deaths} / ${m.assists}',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                const SizedBox(height: 3),
                Text(
                    '${m.remake ? '다시하기' : (m.win ? '승리' : '패배')} · ${m.queueName} · ${m.ago}',
                    style: TextStyle(color: m.remake ? C.muted : (m.win ? C.win : C.loss), fontSize: 12.5)),
                const SizedBox(height: 2),
                Text('CS ${m.cs} (${m.csPerMin}) · 킬관여 ${m.kp}%',
                    style: const TextStyle(color: C.muted, fontSize: 12)),
              ]),
            ),
            if (action != null)
              GestureDetector(
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportScreen(match: m))),
                child: action,
              ),
          ]),
        ),
      ),
      const Hairline(indent: 20),
    ]);
  }
}
