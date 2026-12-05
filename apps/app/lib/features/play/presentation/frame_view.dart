import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

class FrameView extends StatefulWidget {
  const FrameView({required this.rgba, super.key});

  final Uint8List? rgba;

  @override
  State<FrameView> createState() => _FrameViewState();
}

class _FrameViewState extends State<FrameView> {
  ui.Image? _image;
  Uint8List? _pending;
  bool _decoding = false;

  @override
  void didUpdateWidget(FrameView oldWidget) {
    super.didUpdateWidget(oldWidget);
    final rgba = widget.rgba;
    if (rgba != null && !identical(rgba, oldWidget.rgba)) {
      _schedule(rgba);
    }
  }

  @override
  void initState() {
    super.initState();
    final rgba = widget.rgba;
    if (rgba != null) _schedule(rgba);
  }

  void _schedule(Uint8List rgba) {
    _pending = rgba;
    if (!_decoding) _pump();
  }

  Future<void> _pump() async {
    _decoding = true;
    while (mounted && _pending != null) {
      final bytes = _pending!;
      _pending = null;
      final image = await _decode(bytes);
      if (!mounted) {
        image.dispose();
        break;
      }
      final previous = _image;
      setState(() => _image = image);
      previous?.dispose();
    }
    _decoding = false;
  }

  Future<ui.Image> _decode(Uint8List rgba) async {
    final buffer = await ui.ImmutableBuffer.fromUint8List(rgba);
    final descriptor = ui.ImageDescriptor.raw(
      buffer,
      width: 256,
      height: 240,
      pixelFormat: ui.PixelFormat.rgba8888,
    );
    final codec = await descriptor.instantiateCodec();
    final frame = await codec.getNextFrame();
    codec.dispose();
    descriptor.dispose();
    buffer.dispose();
    return frame.image;
  }

  @override
  void dispose() {
    _image?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final image = _image;
    if (image == null) return const ColoredBox(color: Colors.black);
    return RawImage(image: image, fit: BoxFit.fill, filterQuality: FilterQuality.none);
  }
}
