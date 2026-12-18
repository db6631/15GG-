import 'package:flutter/material.dart';

import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'report_screen.dart';

/// AI 코칭 탭: 남은 횟수 + 최근 진 판 목록
class CoachScreen extends StatelessWidget {
  const CoachScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final losses = app.played.where((m) => !m.win).toList();
        final u = app.usage;
        return ListView(padding: EdgeInsets.zero, children: [
          SizedBox(height: MediaQuery.of(context).padding.top + 12),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: Text('AI 코칭', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          ),
          const SizedBox(height: 18),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(color: C.line1, borderRadius: BorderRadius.circular(16)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  const Text('오늘 남은 분석', style: TextStyle(color: C.sub, fontSize: 13)),
                  const Spacer(),
                  Text('${u.remaining} / ${u.limit}',
                      style: const TextStyle(color: C.gold, fontSize: 18, fontWeight: FontWeight.w700)),
                ]),
                const SizedBox(height: 12),
                ClipRRect(
                  borderRadius: BorderRadius.circular(3),
                  child: LinearProgressIndicator(
                    value: u.limit == 0 ? 0 : u.remaining / u.limit,
                    minHeight: 6,
                    backgroundColor: C.line3,
                    color: C.gold,
                  ),
                ),
                const SizedBox(height: 12),
                const Text('진 판을 눌러서 분석해요. 매일 0시에 3회로 채워지고, 만든 리포트는 횟수 없이 다시 볼 수 있어요.',
                    style: TextStyle(color: C.muted, fontSize: 12, height: 1.5)),
              ]),
            ),
          ),
          const SectionLabel('최근 진 판 (최근 20판 중)'),
          if (app.loading && losses.isEmpty)
            const Padding(
                padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator(color: C.gold, strokeWidth: 2)))
          else if (losses.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 20),
              child: Text('최근에 진 판이 없어요. 좋은 흐름이에요!', style: TextStyle(color: C.sub)),
            )
          else
            for (final m in losses) _row(context, m),
          const SizedBox(height: 32),
        ]);
      },
    );
  }

  Widget _row(BuildContext context, MatchSummary m) => Column(children: [
        InkWell(
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReportScreen(match: m))),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
            child: Row(children: [
              ChampIcon(m.championKey, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${m.championName}  ${m.kills}/${m.deaths}/${m.assists}',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text('${m.queueName} · ${m.ago}', style: const TextStyle(color: C.muted, fontSize: 12)),
                ]),
              ),
              m.analyzed ? const Pill('리포트') : const Pill('분석하기', color: C.loss),
            ]),
          ),
        ),
        const Hairline(indent: 20),
      ]);
}
