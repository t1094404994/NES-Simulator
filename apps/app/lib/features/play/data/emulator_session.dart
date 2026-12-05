import 'dart:async';
import 'dart:isolate';
import 'dart:typed_data';

import 'emulator_isolate.dart';

class EmulatorSession {
  final _frames = StreamController<Uint8List>.broadcast();
  final _errors = StreamController<String>.broadcast();
  final _saves = StreamController<Uint8List>.broadcast();
  final _ready = Completer<void>();
  Isolate? _isolate;
  SendPort? _port;
  StreamSubscription<dynamic>? _subscription;

  Stream<Uint8List> get frames => _frames.stream;
  Stream<String> get errors => _errors.stream;
  Stream<Uint8List> get saves => _saves.stream;

  Future<void> start({required Uint8List rom, Uint8List? save}) async {
    final receive = ReceivePort();
    _subscription = receive.listen((message) {
      if (message is SendPort) {
        _port = message;
        _port!.send({'rom': rom, 'save': ?save});
        return;
      }
      if (message is TransferableTypedData) {
        _frames.add(message.materialize().asUint8List());
        return;
      }
      if (message is Map && message['ready'] == true && !_ready.isCompleted) {
        _ready.complete();
        return;
      }
      if (message is Map && message['error'] is String) {
        final text = message['error'] as String;
        if (!_errors.isClosed) _errors.add(text);
        if (!_ready.isCompleted) _ready.completeError(StateError(text));
        return;
      }
      if (message is Map && message['save'] is Uint8List && !_saves.isClosed) {
        _saves.add(message['save'] as Uint8List);
      }
    });
    _isolate = await Isolate.spawn(emulatorMain, receive.sendPort);
    await _ready.future.timeout(const Duration(seconds: 8));
  }

  void setButton(int code, bool pressed) {
    _port?.send(['button', code, pressed]);
  }

  void setPaused(bool paused) {
    _port?.send([paused ? 'pause' : 'resume']);
  }

  Future<void> dispose() async {
    _port?.send(const ['stop']);
    final isolate = _isolate;
    _isolate = null;
    await Future<void>.delayed(const Duration(milliseconds: 200));
    isolate?.kill(priority: Isolate.immediate);
    await _subscription?.cancel();
    await _frames.close();
    await _errors.close();
    await _saves.close();
  }
}
