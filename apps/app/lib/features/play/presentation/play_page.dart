import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:nes_core/nes_core.dart';

import '../../../core/network/nes_api.dart';
import '../../../core/storage/visitor_id.dart';
import '../../library/data/library_repository.dart';
import '../../library/domain/game_entry.dart';
import '../../library/presentation/library_controller.dart';
import '../data/emulator_session.dart';
import '../domain/play_pace.dart';
import 'frame_view.dart';
import 'virtual_pad.dart';

class PlayPage extends ConsumerStatefulWidget {
  const PlayPage({required this.origin, required this.id, super.key});

  final String origin;
  final String id;

  @override
  ConsumerState<PlayPage> createState() => _PlayPageState();
}

class _PlayPageState extends ConsumerState<PlayPage> {
  final _session = EmulatorSession();
  Uint8List? _frame;
  String? _error;
  bool _paused = false;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    _session.frames.listen((frame) {
      if (mounted) setState(() => _frame = frame);
    });
    _session.errors.listen((message) {
      if (mounted) setState(() => _error = message);
    });
    _session.saves.listen((bytes) async {
      final root = await ref.read(documentsPathProvider.future);
      final directory = Directory('$root/saves');
      await directory.create(recursive: true);
      await File('$root/saves/${saveFileName(widget.origin, widget.id)}').writeAsBytes(bytes);
    });
  }

  GameEntry? _gameFrom(AsyncValue<LibrarySnapshot> library) {
    return library.asData?.value.games
        .where((item) => item.origin.name == widget.origin && item.id == widget.id)
        .firstOrNull;
  }

  Future<void> _boot(GameEntry game) async {
    if (_started) return;
    _started = true;
    try {
      final rom = await _romBytes(game);
      final root = await ref.read(documentsPathProvider.future);
      final saveFile = File('$root/saves/${saveFileName(widget.origin, widget.id)}');
      final save = await saveFile.exists() ? await saveFile.readAsBytes() : null;
      await _session.start(rom: rom, save: save);
      if (game.origin == GameOrigin.remote) {
        final api = ref.read(nesApiProvider);
        Future<void>(() async {
          try {
            final visitor = await api.trackPlay(game.id);
            if (visitor != null) {
              await ref.read(visitorIdProvider.notifier).adopt(visitor);
            }
          } catch (_) {}
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = error is StateError ? error.message : '无法启动游戏');
      }
    }
  }

  Future<Uint8List> _romBytes(GameEntry game) async {
    if (game.origin == GameOrigin.builtin) {
      final asset = game.romAsset;
      if (asset == null) throw StateError('没有内置 ROM');
      final data = await rootBundle.load(asset);
      return data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes);
    }
    final path = game.localPath;
    if (path == null) throw StateError('请先下载游戏');
    return File(path).readAsBytes();
  }

  @override
  void dispose() {
    unawaited(_session.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final library = ref.watch(libraryControllerProvider);
    ref.listen(libraryControllerProvider, (previous, next) {
      final game = _gameFrom(next);
      if (game != null) _boot(game);
    });
    final game = _gameFrom(library);
    if (game != null && !_started) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _boot(game);
      });
    }
    return Scaffold(
      backgroundColor: const Color(0xFF1A120E),
      body: SafeArea(
        child: Column(
          children: [
            Row(
              children: [
                IconButton(
                  onPressed: () => context.pop(),
                  icon: const Icon(Icons.arrow_back, color: Color(0xFFF3EADF)),
                ),
                Expanded(
                  child: Text(
                    game == null ? 'NES' : displayTitle(game),
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Color(0xFFF3EADF), fontSize: 18),
                  ),
                ),
                IconButton(
                  onPressed: _error != null
                      ? null
                      : () {
                          final next = !_paused;
                          setState(() => _paused = next);
                          _session.setPaused(next);
                        },
                  icon: Icon(_paused ? Icons.play_arrow : Icons.pause, color: const Color(0xFFF3EADF)),
                ),
              ],
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(_error!, style: const TextStyle(color: Color(0xFFFFB4A8))),
              ),
            Expanded(
              child: ColoredBox(
                color: Colors.black,
                child: Center(
                  child: AspectRatio(
                    aspectRatio: 256 / 240,
                    child: FrameView(rgba: _frame),
                  ),
                ),
              ),
            ),
            VirtualPad(
              onButton: (button, pressed) => _session.setButton(padButtonCode(button), pressed),
            ),
          ],
        ),
      ),
    );
  }
}
