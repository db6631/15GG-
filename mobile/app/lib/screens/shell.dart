import 'package:flutter/material.dart';

import '../state.dart';
import '../theme.dart';
import 'coach_screen.dart';
import 'home_screen.dart';
import 'matches_screen.dart';
import 'settings_screen.dart';

/// 하단 탭 (홈 / 전적 / AI 코칭 / 설정)
class Shell extends StatefulWidget {
  const Shell({super.key});
  static void goTab(BuildContext context, int i) => context.findAncestorStateOfType<_ShellState>()?.go(i);
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _i = 0;
  void go(int i) => setState(() => _i = i);

  @override
  void initState() {
    super.initState();
    app.load();
  }

  static const _items = [
    (Icons.home_outlined, Icons.home, '홈'),
    (Icons.format_list_bulleted, Icons.format_list_bulleted, '전적'),
    (Icons.auto_awesome_outlined, Icons.auto_awesome, 'AI 코칭'),
    (Icons.settings_outlined, Icons.settings, '설정'),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(index: _i, children: const [HomeScreen(), MatchesScreen(), CoachScreen(), SettingsScreen()]),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(color: C.bg, border: Border(top: BorderSide(color: C.line2))),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 68,
            child: Row(children: [
              for (var k = 0; k < _items.length; k++)
                Expanded(
                  child: InkWell(
                    onTap: () => go(k),
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      Icon(k == _i ? _items[k].$2 : _items[k].$1, size: 22, color: k == _i ? C.text : C.muted),
                      const SizedBox(height: 4),
                      Text(_items[k].$3,
                          style: TextStyle(
                              fontSize: 11,
                              color: k == _i ? C.text : C.muted,
                              fontWeight: k == _i ? FontWeight.w600 : FontWeight.w400)),
                    ]),
                  ),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}
