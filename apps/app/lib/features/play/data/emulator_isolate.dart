import 'dart:isolate';
import 'dart:typed_data';

import 'package:nes_core/nes_core.dart';

import '../domain/play_pace.dart';

void emulatorMain(SendPort ui) {
  final inbox = ReceivePort();
  final pending = <Object?>[];
  Uint8List? rom;
  Uint8List? save;
  var bootReady = false;
  inbox.listen((message) {
    if (!bootReady && message is Map && message['rom'] is Uint8List) {
      rom = message['rom'] as Uint8List;
      final incoming = message['save'];
      if (incoming is Uint8List) save = incoming;
      bootReady = true;
      return;
    }
    pending.add(message);
  });
  ui.send(inbox.sendPort);

  Future<void>(() async {
    while (!bootReady) {
      await Future<void>.delayed(Duration.zero);
    }
    final bytes = rom;
    if (bytes == null) return;
    final emulator = NesEmulator();
    try {
      final loaded = emulator.loadRom(bytes);
      if (loaded != NesResult.ok) {
        ui.send({'error': nesResultMessage(loaded, emulator.lastError())});
        return;
      }
      final battery = save;
      if (battery != null && battery.isNotEmpty) {
        emulator.importSave(battery);
      }
      NesAudio.start();
      ui.send({'ready': true});
      var paused = false;
      var stopped = false;
      while (!stopped) {
        final wait = paused || shouldWaitForAudio(NesAudio.queued());
        await Future<void>.delayed(wait ? const Duration(milliseconds: 4) : Duration.zero);
        for (final message in pending) {
          if (message is List && message.isNotEmpty && message.first == 'stop') {
            stopped = true;
          } else if (message is List && message.isNotEmpty && message.first == 'pause') {
            paused = true;
            NesAudio.setPaused(true);
          } else if (message is List && message.isNotEmpty && message.first == 'resume') {
            paused = false;
            NesAudio.setPaused(false);
          } else if (message is List && message.length >= 3 && message.first == 'button') {
            final code = message[1];
            final pressed = message[2] == true;
            if (code is int) {
              final button = PadButton.values[code];
              emulator.setButton(button, pressed);
            }
          }
        }
        pending.clear();
        if (stopped || paused) continue;
        final stepped = emulator.stepFrame();
        if (stepped != NesResult.ok) {
          ui.send({'error': nesResultMessage(stepped, emulator.lastError())});
          break;
        }
        final frame = emulator.copyFrame();
        if (frame == null || frame.length != nesFrameBytes) {
          ui.send({'error': '画面数据无效'});
          break;
        }
        ui.send(TransferableTypedData.fromList([frame]));
        final audio = emulator.copyAudio();
        if (audio != null && audio.isNotEmpty) {
          var offset = 0;
          while (offset < audio.length) {
            final wrote = NesAudio.write(Float32List.sublistView(audio, offset));
            if (wrote <= 0) break;
            offset += wrote;
          }
        }
        if (emulator.takeSaveDirty() == true) {
          final exported = emulator.exportSave();
          if (exported != null) ui.send({'save': exported});
        }
      }
    } catch (error) {
      ui.send({'error': '$error'});
    } finally {
      NesAudio.stop();
      emulator.dispose();
      inbox.close();
    }
  });
}
