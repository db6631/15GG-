import 'package:flutter/material.dart';

import '../api.dart';
import '../config.dart';
import '../state.dart';
import '../store.dart';
import '../theme.dart';
import '../widgets.dart';
import 'shell.dart';

/// 1. 시작 · 소환사 검색
class StartScreen extends StatefulWidget {
  const StartScreen({super.key});
  @override
  State<StartScreen> createState() => _StartScreenState();
}

class _StartScreenState extends State<StartScreen> {
  final _name = TextEditingController();
  final _tag = TextEditingController(text: 'KR1');
  bool _busy = false;
  String? _error;

  Future<void> _go([String? preset]) async {
    if (preset != null) {
      final parts = preset.split('#');
      _name.text = parts.first;
      _tag.text = parts.length > 1 ? parts[1] : 'KR1';
    }
    final name = _name.text.trim();
    final tag = _tag.text.trim().replaceFirst('#', '');
    if (name.isEmpty || tag.isEmpty) {
      setState(() => _error = '닉네임과 #태그를 모두 입력해 주세요.');
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final p = await Api.profile(name, tag);
      await Store.setUser(p.puuid, p.gameName, p.tagLine);
      app.reset();
      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const Shell()), (_) => false);
    } catch (e) {
      setState(() => _error = e.toString());
    }
    if (mounted) setState(() => _busy = false);
  }

  InputDecoration _deco(String hint) => InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(color: C.muted),
        filled: true,
        fillColor: C.line1,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: C.line3)),
        enabledBorder:
            OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: C.line3)),
        focusedBorder:
            OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: C.gold)),
      );

  @override
  Widget build(BuildContext context) {
    final recent = Store.recentSearches;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          children: [
            const SizedBox(height: 72),
            const Text('15GG', style: TextStyle(color: C.gold, fontSize: 15, fontWeight: FontWeight.w800, letterSpacing: 3)),
            const SizedBox(height: 18),
            const Text('진 판에서\n배우는 롤', style: TextStyle(fontSize: 34, fontWeight: FontWeight.w700, height: 1.25)),
            const SizedBox(height: 12),
            const Text('내 라이엇 ID만 넣으면 돼요. 가입은 없어요.', style: TextStyle(color: C.sub, fontSize: 15)),
            if (demoMode) ...[
              const SizedBox(height: 14),
              const Pill('체험용 화면 · 샘플 데이터'),
            ],
            const SizedBox(height: 40),
            Row(children: [
              Expanded(
                flex: 3,
                child: TextField(
                  controller: _name,
                  textInputAction: TextInputAction.next,
                  style: const TextStyle(fontSize: 16),
                  decoration: _deco('게임 닉네임'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                flex: 2,
                child: TextField(
                  controller: _tag,
                  textInputAction: TextInputAction.go,
                  onSubmitted: (_) => _go(),
                  style: const TextStyle(fontSize: 16),
                  decoration: _deco('태그').copyWith(prefixText: '# ', prefixStyle: const TextStyle(color: C.muted)),
                ),
              ),
            ]),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: C.loss, fontSize: 13)),
            ],
            const SizedBox(height: 20),
            PrimaryButton(label: '시작하기', busy: _busy, onTap: _go),
            if (recent.isNotEmpty) ...[
              const SizedBox(height: 36),
              Row(children: [
                const Text('최근 검색', style: TextStyle(color: C.sub, fontSize: 13)),
                const Spacer(),
                GestureDetector(
                  onTap: () async {
                    await Store.clearRecent();
                    setState(() {});
                  },
                  child: const Text('지우기', style: TextStyle(color: C.muted, fontSize: 13)),
                ),
              ]),
              const SizedBox(height: 6),
              for (final r in recent) ...[
                InkWell(
                  onTap: _busy ? null : () => _go(r),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    child: Row(children: [
                      const Icon(Icons.history, size: 18, color: C.muted),
                      const SizedBox(width: 12),
                      Text(r, style: const TextStyle(fontSize: 15)),
                    ]),
                  ),
                ),
                const Hairline(),
              ],
            ],
            const SizedBox(height: 48),
            const Text(riotLegal, style: TextStyle(color: C.muted, fontSize: 10.5, height: 1.5)),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }
}
