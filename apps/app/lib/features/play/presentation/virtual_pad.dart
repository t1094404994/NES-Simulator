import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:nes_core/nes_core.dart';

class VirtualPad extends StatelessWidget {
  const VirtualPad({required this.onButton, super.key});

  final void Function(PadButton button, bool pressed) onButton;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
      child: Row(
        children: [
          _Dpad(onButton: onButton),
          const Spacer(),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _PadKey(label: 'SELECT', onChanged: (pressed) => onButton(PadButton.select, pressed)),
              const SizedBox(height: 12),
              _PadKey(label: 'START', onChanged: (pressed) => onButton(PadButton.start, pressed)),
            ],
          ),
          const Spacer(),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _PadKey(
                label: 'B',
                round: true,
                color: const Color(0xFFF3EADF),
                foreground: const Color(0xFF1A120E),
                onChanged: (pressed) => onButton(PadButton.b, pressed),
              ),
              const SizedBox(height: 18),
              _PadKey(
                label: 'A',
                round: true,
                color: const Color(0xFFC2410C),
                onChanged: (pressed) => onButton(PadButton.a, pressed),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Dpad extends StatelessWidget {
  const _Dpad({required this.onButton});

  final void Function(PadButton button, bool pressed) onButton;

  @override
  Widget build(BuildContext context) {
    Widget key(String arrow, PadButton button) {
      return _PadKey(label: arrow, onChanged: (pressed) => onButton(button, pressed));
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        key('↑', PadButton.up),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            key('←', PadButton.left),
            const SizedBox(width: 36),
            key('→', PadButton.right),
          ],
        ),
        key('↓', PadButton.down),
      ],
    );
  }
}

class _PadKey extends StatelessWidget {
  const _PadKey({
    required this.label,
    required this.onChanged,
    this.round = false,
    this.color = const Color(0xFF2C241E),
    this.foreground = const Color(0xFFF3EADF),
  });

  final String label;
  final ValueChanged<bool> onChanged;
  final bool round;
  final Color color;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return Listener(
      onPointerDown: (_) {
        HapticFeedback.selectionClick();
        onChanged(true);
      },
      onPointerUp: (_) => onChanged(false),
      onPointerCancel: (_) => onChanged(false),
      child: Container(
        width: round ? 72 : 64,
        height: round ? 72 : 44,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(round ? 36 : 12),
        ),
        child: Text(
          label,
          style: TextStyle(color: foreground, fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}
