import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../config.dart';
import '../state.dart';
import '../store.dart';
import '../theme.dart';
import '../widgets.dart';
import 'start_screen.dart';

/// 6. 설정
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  static const version = '0.1.0 베타';

  Widget _row(String title, {String? value, VoidCallback? onTap, Color? color}) => Column(children: [
        InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Row(children: [
              Expanded(child: Text(title, style: TextStyle(fontSize: 15, color: color ?? C.text))),
              if (value != null) Text(value, style: const TextStyle(color: C.sub, fontSize: 14)),
              if (onTap != null) ...[
                const SizedBox(width: 6),
                const Icon(Icons.chevron_right, color: C.muted, size: 20),
              ],
            ]),
          ),
        ),
        const Hairline(indent: 20),
      ]);

  Future<void> _changeId() async {
    await Store.clearUser();
    app.reset();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const StartScreen()), (_) => false);
  }

  Future<void> _open(String url) async {
    if (url.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('준비 중이에요')));
      return;
    }
    await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: C.line1,
        title: const Text('내 데이터 삭제'),
        content: const Text('저장된 AI 리포트와 사용 기록, 이 기기에 저장된 라이엇 ID를 지워요. 되돌릴 수 없어요.',
            style: TextStyle(color: C.sub, height: 1.5)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('취소', style: TextStyle(color: C.sub))),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('삭제', style: TextStyle(color: C.loss))),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await Api.deleteMyData(app.puuid);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      return;
    }
    await Store.clearRecent();
    await _changeId();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final u = app.usage;
        return ListView(padding: EdgeInsets.zero, children: [
          SizedBox(height: MediaQuery.of(context).padding.top + 12),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: Text('설정', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          ),
          const SectionLabel('계정'),
          _row('라이엇 ID', value: '${Store.gameName}#${Store.tagLine}'),
          _row('라이엇 ID 변경', onTap: _changeId),
          const SectionLabel('AI 코칭'),
          _row('오늘 사용한 분석', value: '${u.used} / ${u.limit}'),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: Row(children: [
              const Expanded(child: Text('리포트 말투', style: TextStyle(fontSize: 15))),
              for (final t in const [('soft', '부드럽게'), ('direct', '직설적으로')]) ...[
                const SizedBox(width: 8),
                GestureDetector(
                  onTap: () async {
                    await Store.setTone(t.$1);
                    setState(() {});
                  },
                  child: Pill(t.$2, color: Store.tone == t.$1 ? C.text : C.muted, filled: Store.tone == t.$1),
                ),
              ],
            ]),
          ),
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 0, 20, 12),
            child: Text('새로 만드는 리포트부터 적용돼요.', style: TextStyle(color: C.muted, fontSize: 12)),
          ),
          const Hairline(indent: 20),
          const SectionLabel('정보'),
          _row('이용약관', onTap: () => _open(termsUrl.isNotEmpty ? termsUrl : (apiBase.isEmpty ? '' : '$apiBase/terms'))),
          _row('개인정보처리방침',
              onTap: () => _open(privacyUrl.isNotEmpty ? privacyUrl : (apiBase.isEmpty ? '' : '$apiBase/privacy'))),
          _row('버전', value: version),
          _row('내 데이터 삭제', color: C.loss, onTap: _delete),
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 28, 20, 40),
            child: Text(riotLegal, style: TextStyle(color: C.muted, fontSize: 10.5, height: 1.5)),
          ),
        ]);
      },
    );
  }
}
