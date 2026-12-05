import 'dart:ffi';
import 'dart:io';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';

// FFI signatures are private typedefs used by the public binding fields.
// ignore_for_file: library_private_types_in_public_api

import 'nes_buttons.dart';
import 'nes_status.dart';

class NesBindings {
  NesBindings(DynamicLibrary library)
    : create = library.lookupFunction<_CreateC, _CreateDart>('nes_create'),
      destroy = library.lookupFunction<_DestroyC, _DestroyDart>('nes_destroy'),
      loadRom = library.lookupFunction<_LoadRomC, _LoadRomDart>('nes_load_rom'),
      setButton = library.lookupFunction<_SetButtonC, _SetButtonDart>('nes_set_button'),
      stepFrame = library.lookupFunction<_StepC, _StepDart>('nes_step_frame'),
      getFrame = library.lookupFunction<_GetFrameC, _GetFrameDart>('nes_get_frame'),
      getAudio = library.lookupFunction<_GetAudioC, _GetAudioDart>('nes_get_audio'),
      lastError = library.lookupFunction<_LastErrorC, _LastErrorDart>('nes_last_error'),
      getSaveSize = library.lookupFunction<_GetSaveSizeC, _GetSaveSizeDart>('nes_get_save_size'),
      exportSave = library.lookupFunction<_ExportSaveC, _ExportSaveDart>('nes_export_save'),
      importSave = library.lookupFunction<_ImportSaveC, _ImportSaveDart>('nes_import_save'),
      takeSaveDirty = library.lookupFunction<_TakeDirtyC, _TakeDirtyDart>('nes_take_save_dirty'),
      audioStart = library.lookupFunction<_AudioStartC, _AudioStartDart>('nes_audio_start'),
      audioStop = library.lookupFunction<_AudioStartC, _AudioStartDart>('nes_audio_stop'),
      audioSetPaused = library.lookupFunction<_AudioPauseC, _AudioPauseDart>('nes_audio_set_paused'),
      audioWrite = library.lookupFunction<_AudioWriteC, _AudioWriteDart>('nes_audio_write'),
      audioQueued = library.lookupFunction<_AudioQueuedC, _AudioQueuedDart>('nes_audio_queued');

  final _CreateDart create;
  final _DestroyDart destroy;
  final _LoadRomDart loadRom;
  final _SetButtonDart setButton;
  final _StepDart stepFrame;
  final _GetFrameDart getFrame;
  final _GetAudioDart getAudio;
  final _LastErrorDart lastError;
  final _GetSaveSizeDart getSaveSize;
  final _ExportSaveDart exportSave;
  final _ImportSaveDart importSave;
  final _TakeDirtyDart takeSaveDirty;
  final _AudioStartDart audioStart;
  final _AudioStartDart audioStop;
  final _AudioPauseDart audioSetPaused;
  final _AudioWriteDart audioWrite;
  final _AudioQueuedDart audioQueued;
}

DynamicLibrary openNesLibrary() {
  if (Platform.isAndroid) return DynamicLibrary.open('libnes_core.so');
  if (Platform.isIOS || Platform.isMacOS) {
    return DynamicLibrary.open('nes_core.framework/nes_core');
  }
  throw UnsupportedError('NES core is not built for ${Platform.operatingSystem}');
}

NesBindings? _bindings;

NesBindings nesBindings() => _bindings ??= NesBindings(openNesLibrary());

typedef _CreateC = Pointer<Void> Function();
typedef _CreateDart = Pointer<Void> Function();
typedef _DestroyC = Void Function(Pointer<Void>);
typedef _DestroyDart = void Function(Pointer<Void>);
typedef _LoadRomC = Int32 Function(Pointer<Void>, Pointer<Uint8>, Size);
typedef _LoadRomDart = int Function(Pointer<Void>, Pointer<Uint8>, int);
typedef _SetButtonC = Int32 Function(Pointer<Void>, Int32, Int32, Int32);
typedef _SetButtonDart = int Function(Pointer<Void>, int, int, int);
typedef _StepC = Int32 Function(Pointer<Void>);
typedef _StepDart = int Function(Pointer<Void>);
typedef _GetFrameC = Int32 Function(Pointer<Void>, Pointer<Pointer<Uint8>>, Pointer<Size>);
typedef _GetFrameDart = int Function(Pointer<Void>, Pointer<Pointer<Uint8>>, Pointer<Size>);
typedef _GetAudioC =
    Int32 Function(Pointer<Void>, Pointer<Pointer<Float>>, Pointer<Size>, Pointer<Uint32>);
typedef _GetAudioDart =
    int Function(Pointer<Void>, Pointer<Pointer<Float>>, Pointer<Size>, Pointer<Uint32>);
typedef _LastErrorC = Pointer<Utf8> Function(Pointer<Void>);
typedef _LastErrorDart = Pointer<Utf8> Function(Pointer<Void>);
typedef _GetSaveSizeC = Int32 Function(Pointer<Void>, Pointer<Size>);
typedef _GetSaveSizeDart = int Function(Pointer<Void>, Pointer<Size>);
typedef _ExportSaveC = Int32 Function(Pointer<Void>, Pointer<Uint8>, Size);
typedef _ExportSaveDart = int Function(Pointer<Void>, Pointer<Uint8>, int);
typedef _ImportSaveC = Int32 Function(Pointer<Void>, Pointer<Uint8>, Size);
typedef _ImportSaveDart = int Function(Pointer<Void>, Pointer<Uint8>, int);
typedef _TakeDirtyC = Int32 Function(Pointer<Void>, Pointer<Int32>);
typedef _TakeDirtyDart = int Function(Pointer<Void>, Pointer<Int32>);
typedef _AudioStartC = Void Function();
typedef _AudioStartDart = void Function();
typedef _AudioPauseC = Void Function(Int32);
typedef _AudioPauseDart = void Function(int);
typedef _AudioWriteC = Int32 Function(Pointer<Float>, Int32);
typedef _AudioWriteDart = int Function(Pointer<Float>, int);
typedef _AudioQueuedC = Int32 Function();
typedef _AudioQueuedDart = int Function();

/// One emulator handle. Every call must happen on the same isolate.
class NesEmulator {
  NesEmulator() : _bindings = nesBindings(), _handle = nesBindings().create() {
    if (_handle == nullptr) {
      throw StateError('nes_create failed');
    }
  }

  final NesBindings _bindings;
  Pointer<Void> _handle;

  NesResult loadRom(Uint8List bytes) {
    final pointer = malloc<Uint8>(bytes.length);
    pointer.asTypedList(bytes.length).setAll(0, bytes);
    try {
      return NesResult.fromCode(_bindings.loadRom(_handle, pointer, bytes.length));
    } finally {
      malloc.free(pointer);
    }
  }

  NesResult setButton(PadButton button, bool pressed, {int player = 1}) {
    return NesResult.fromCode(
      _bindings.setButton(_handle, player, padButtonCode(button), pressed ? 1 : 0),
    );
  }

  NesResult stepFrame() => NesResult.fromCode(_bindings.stepFrame(_handle));

  Uint8List? copyFrame() {
    final data = malloc<Pointer<Uint8>>();
    final size = malloc<Size>();
    try {
      final status = _bindings.getFrame(_handle, data, size);
      if (status != NesResult.ok.code || data.value == nullptr) return null;
      return Uint8List.fromList(data.value.asTypedList(size.value));
    } finally {
      malloc.free(data);
      malloc.free(size);
    }
  }

  Float32List? copyAudio() {
    final data = malloc<Pointer<Float>>();
    final count = malloc<Size>();
    final rate = malloc<Uint32>();
    try {
      final status = _bindings.getAudio(_handle, data, count, rate);
      if (status != NesResult.ok.code || data.value == nullptr) return null;
      return Float32List.fromList(data.value.asTypedList(count.value));
    } finally {
      malloc.free(data);
      malloc.free(count);
      malloc.free(rate);
    }
  }

  String lastError() {
    final pointer = _bindings.lastError(_handle);
    if (pointer == nullptr) return '';
    return pointer.toDartString();
  }

  Uint8List? exportSave() {
    final size = malloc<Size>();
    try {
      final sizeStatus = _bindings.getSaveSize(_handle, size);
      if (sizeStatus != NesResult.ok.code || size.value <= 0) return null;
      final buffer = malloc<Uint8>(size.value);
      try {
        final status = _bindings.exportSave(_handle, buffer, size.value);
        if (status != NesResult.ok.code) return null;
        return Uint8List.fromList(buffer.asTypedList(size.value));
      } finally {
        malloc.free(buffer);
      }
    } finally {
      malloc.free(size);
    }
  }

  NesResult importSave(Uint8List bytes) {
    final pointer = malloc<Uint8>(bytes.length);
    pointer.asTypedList(bytes.length).setAll(0, bytes);
    try {
      return NesResult.fromCode(_bindings.importSave(_handle, pointer, bytes.length));
    } finally {
      malloc.free(pointer);
    }
  }

  bool? takeSaveDirty() {
    final dirty = malloc<Int32>();
    try {
      final status = _bindings.takeSaveDirty(_handle, dirty);
      if (status != NesResult.ok.code) return null;
      return dirty.value != 0;
    } finally {
      malloc.free(dirty);
    }
  }

  void dispose() {
    if (_handle == nullptr) return;
    _bindings.destroy(_handle);
    _handle = nullptr;
  }
}

class NesAudio {
  static void start() => nesBindings().audioStart();
  static void stop() => nesBindings().audioStop();
  static void setPaused(bool paused) => nesBindings().audioSetPaused(paused ? 1 : 0);

  static int write(Float32List samples) {
    if (samples.isEmpty) return 0;
    final pointer = malloc<Float>(samples.length);
    pointer.asTypedList(samples.length).setAll(0, samples);
    try {
      return nesBindings().audioWrite(pointer, samples.length);
    } finally {
      malloc.free(pointer);
    }
  }

  static int queued() => nesBindings().audioQueued();
}
