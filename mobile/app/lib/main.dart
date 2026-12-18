import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'screens/shell.dart';
import 'screens/start_screen.dart';
import 'store.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Store.init();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: C.bg,
    systemNavigationBarIconBrightness: Brightness.light,
  ));
  runApp(const GG15App());
}

class GG15App extends StatelessWidget {
  const GG15App({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '15GG',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: Store.hasUser ? const Shell() : const StartScreen(),
    );
  }
}
