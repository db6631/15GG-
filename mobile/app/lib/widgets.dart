import 'package:flutter/material.dart';

import 'api.dart';
import 'theme.dart';

class Hairline extends StatelessWidget {
  final double indent;
  const Hairline({super.key, this.indent = 0});
  @override
  Widget build(BuildContext context) =>
      Container(margin: EdgeInsets.only(left: indent), height: 1, color: C.line2);
}

class ChampIcon extends StatelessWidget {
  final String champKey;
  final double size;
  const ChampIcon(this.champKey, {super.key, this.size = 40});
  @override
  Widget build(BuildContext context) {
    final fallback = Container(width: size, height: size, color: C.line3);
    if (champKey.isEmpty) return ClipRRect(borderRadius: BorderRadius.circular(size * .22), child: fallback);
    return ClipRRect(
      borderRadius: BorderRadius.circular(size * .22),
      child: Image.network(
        Api.champIcon(champKey),
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      ),
    );
  }
}

class PrimaryButton extends StatelessWidget {
  final String label;
  final String? sub;
  final VoidCallback? onTap;
  final bool busy;
  const PrimaryButton({super.key, required this.label, this.sub, this.onTap, this.busy = false});

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null && !busy;
    return SizedBox(
      width: double.infinity,
      height: sub == null ? 52 : 58,
      child: Material(
        color: enabled ? C.text : C.line3,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: enabled ? onTap : null,
          child: Center(
            child: busy
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: C.bg))
                : Column(mainAxisSize: MainAxisSize.min, children: [
                    Text(label,
                        style: TextStyle(
                            color: enabled ? C.bg : C.muted, fontSize: 16, fontWeight: FontWeight.w700)),
                    if (sub != null)
                      Text(sub!, style: TextStyle(color: enabled ? const Color(0xFF55555C) : C.muted, fontSize: 12)),
                  ]),
          ),
        ),
      ),
    );
  }
}

class SectionLabel extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const SectionLabel(this.text, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 28, 20, 10),
        child: Row(children: [
          Text(text, style: const TextStyle(color: C.sub, fontSize: 13, fontWeight: FontWeight.w600, letterSpacing: .2)),
          const Spacer(),
          if (trailing != null) trailing!,
        ]),
      );
}

class WinLossTag extends StatelessWidget {
  final bool win;
  final bool remake;
  const WinLossTag(this.win, {super.key, this.remake = false});
  @override
  Widget build(BuildContext context) {
    final color = remake ? C.muted : (win ? C.win : C.loss);
    return Container(width: 3, height: 44, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2)));
  }
}

class Pill extends StatelessWidget {
  final String text;
  final Color color;
  final bool filled;
  const Pill(this.text, {super.key, this.color = C.gold, this.filled = false});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: filled ? color : Colors.transparent,
          border: Border.all(color: color.withOpacity(filled ? 1 : .55)),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(text,
            style: TextStyle(color: filled ? C.bg : color, fontSize: 12, fontWeight: FontWeight.w600)),
      );
}

class ErrorView extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  const ErrorView(this.message, {super.key, required this.onRetry});
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: C.sub, height: 1.5)),
            const SizedBox(height: 16),
            TextButton(onPressed: onRetry, child: const Text('다시 시도', style: TextStyle(color: C.gold))),
          ]),
        ),
      );
}

String comma(int n) {
  final s = n.toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write(',');
    b.write(s[i]);
  }
  return b.toString();
}
