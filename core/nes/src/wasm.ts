import { NesButton } from './controller';
import { type PrgCheat } from './gameGenie';
import { SAMPLE_PER_FRAME, SAMPLE_PER_SEC } from './apu';
import { CATCHUP_BUDGET_MS, catchUpLimit, FrameEncoder, type NesAudioFrame, type NesFrame, type NesFrameMode, type NesPlayer, type NesStats } from './nes';

export interface WasmModule {
  HEAPU8: Uint8Array;
  HEAPU32: Uint32Array;
  HEAPF32: Float32Array;
  UTF8ToString(pointer: number): string;
  _malloc(size: number): number;
  _free(pointer: number): void;
  _nes_create(): number;
  _nes_destroy(handle: number): void;
  _nes_load_rom(handle: number, data: number, size: number): number;
  _nes_set_button(handle: number, player: number, button: number, pressed: number): number;
  _nes_set_audio_enabled?(handle: number, enabled: number): number;
  _nes_step_frame(handle: number): number;
  _nes_step_frame_no_video?(handle: number): number;
  _nes_step_frames(handle: number, count: number, audio: number, capacity: number, completed: number): number;
  _nes_step_frames_no_video?(handle: number, count: number, audio: number, capacity: number, completed: number): number;
  _nes_get_frame(handle: number, data: number, size: number): number;
  _nes_get_audio(handle: number, data: number, count: number, rate: number): number;
  _nes_last_error(handle: number): number;
  _nes_get_save_size(handle: number, size: number): number;
  _nes_export_save(handle: number, data: number, size: number): number;
  _nes_import_save(handle: number, data: number, size: number): number;
  _nes_take_save_dirty(handle: number, dirty: number): number;
  _nes_get_state_size?(handle: number, size: number): number;
  _nes_export_state?(handle: number, data: number, size: number): number;
  _nes_import_state?(handle: number, data: number, size: number): number;
  _nes_set_cheats?(handle: number, data: number, size: number): number;
}

type ModuleFactory = (options?: { wasmBinary?: Uint8Array }) => Promise<WasmModule>;

/** 检测 Emscripten 原生 WASM 异常处理所需的 tag 和 try/catch 指令。 */
export function supportsWasmExceptions(): boolean {
  return typeof WebAssembly !== 'undefined' && WebAssembly.validate(new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0,
    1, 4, 1, 96, 0, 0,
    3, 2, 1, 0,
    13, 3, 1, 0, 0,
    10, 11, 1, 9, 0, 6, 64, 8, 0, 7, 0, 11, 11,
  ]));
}

/** 加载 Emscripten 模块；URL 应指向同源的 nes-core.mjs。 */
export async function loadWasmModule(url: string, wasmBinary?: Uint8Array): Promise<WasmModule> {
  const moduleUrl = typeof globalThis.location === 'undefined' ? url : new URL(url, globalThis.location.href).href;
  const module: { default: ModuleFactory } = await import(/* webpackIgnore: true */ /* @vite-ignore */ moduleUrl);
  return module.default(wasmBinary ? { wasmBinary } : undefined);
}

/** 与 Web 宿主使用的 Nes 接口兼容。 */
export class WasmNes {
  onFrame: ((frame: NesFrame) => void) | null = null;
  onAudio: ((audio: NesAudioFrame) => void) | null = null;
  onPresent: (() => void) | null = null;
  onStats: ((stats: NesStats) => void) | null = null;
  onSaveDirty: (() => void) | null = null;
  onError: ((error: Error) => void) | null = null;

  private readonly handle: number;
  private readonly scratch: number;
  private readonly batchAudio: number;
  private readonly frame = new Uint8ClampedArray(256 * 240 * 4);
  private readonly frameEncoder = new FrameEncoder();
  private loaded = false;
  private frameDirty = false;
  private frameAvailable = true;
  private audioEnabled = true;
  private battery = false;
  private paused = true;
  private disposed = false;
  private animation: number | null = null;
  private speed = 1;
  private nextTime = 0;
  private debug = false;
  private statsStart = 0;
  private presentCount = 0;
  private simCount = 0;

  constructor(private readonly module: WasmModule) {
    if (typeof module._nes_step_frames !== 'function') {
      throw new Error('WASM core is outdated; rebuild it with pnpm --filter nes-simulator build:wasm');
    }
    this.handle = module._nes_create();
    if (!this.handle) throw new Error('Unable to allocate WASM emulator');
    this.scratch = module._malloc(12);
    if (!this.scratch) {
      module._nes_destroy(this.handle);
      throw new Error('Unable to allocate WASM scratch memory');
    }
    this.batchAudio = module._malloc(16 * SAMPLE_PER_FRAME * Float32Array.BYTES_PER_ELEMENT);
    if (!this.batchAudio) {
      module._free(this.scratch);
      module._nes_destroy(this.handle);
      throw new Error('Unable to allocate WASM batch audio');
    }
  }

  private check(status: number, operation: string): void {
    if (status === 0) return;
    const pointer = this.module._nes_last_error(this.handle);
    const detail = pointer ? this.module.UTF8ToString(pointer) : '';
    throw new Error(`${operation} failed (status ${status})${detail ? `: ${detail}` : ''}`);
  }

  private withBytes<T>(bytes: Uint8Array, action: (pointer: number) => T): T {
    const pointer = this.module._malloc(Math.max(1, bytes.length));
    if (!pointer) throw new Error('Unable to allocate WASM buffer');
    try {
      this.module.HEAPU8.set(bytes, pointer);
      return action(pointer);
    } finally {
      this.module._free(pointer);
    }
  }

  loadRom(buffer: ArrayBuffer): boolean {
    const status = this.withBytes(new Uint8Array(buffer), (pointer) =>
      this.module._nes_load_rom(this.handle, pointer, buffer.byteLength));
    if (status === 2 || status === 3) {
      this.loaded = false;
      this.battery = false;
      return false;
    }
    this.check(status, 'Loading ROM');
    this.loaded = true;
    this.frame.fill(0);
    this.frameDirty = false;
    this.frameAvailable = true;
    this.frameEncoder.requestKeyframe();
    const batteryStatus = this.module._nes_get_save_size(this.handle, this.scratch);
    if (batteryStatus !== 5) this.check(batteryStatus, 'Getting save size');
    this.battery = batteryStatus === 0;
    this.nextTime = 0;
    return true;
  }

  hasBattery(): boolean {
    if (!this.loaded) return false;
    return this.battery;
  }

  private saveSize(): number {
    const status = this.module._nes_get_save_size(this.handle, this.scratch);
    this.check(status, 'Getting save size');
    return this.module.HEAPU32[this.scratch >>> 2];
  }

  exportSave(): Uint8Array | null {
    if (!this.hasBattery()) return null;
    const size = this.saveSize();
    const pointer = this.module._malloc(size);
    if (!pointer) throw new Error('Unable to allocate WASM save buffer');
    try {
      this.check(this.module._nes_export_save(this.handle, pointer, size), 'Exporting save');
      return this.module.HEAPU8.slice(pointer, pointer + size);
    } finally {
      this.module._free(pointer);
    }
  }

  exportState(): Uint8Array {
    if (!this.loaded) throw new Error('no ROM');
    const sizeOf = this.module._nes_get_state_size;
    const exportState = this.module._nes_export_state;
    if (!sizeOf || !exportState) throw new Error('WASM core lacks machine state; rebuild it');
    this.check(sizeOf(this.handle, this.scratch), 'Getting machine state size');
    const size = this.module.HEAPU32[this.scratch >>> 2];
    const pointer = this.module._malloc(size);
    if (!pointer) throw new Error('Unable to allocate WASM state buffer');
    try {
      this.check(exportState(this.handle, pointer, size), 'Exporting machine state');
      return this.module.HEAPU8.slice(pointer, pointer + size);
    } finally {
      this.module._free(pointer);
    }
  }

  importState(bytes: Uint8Array): void {
    const importState = this.module._nes_import_state;
    if (!importState) throw new Error('WASM core lacks machine state; rebuild it');
    this.withBytes(bytes, (pointer) =>
      this.check(importState(this.handle, pointer, bytes.length), 'Importing machine state'));
    this.frameEncoder.requestKeyframe();
  }

  importSave(bytes: Uint8Array): void {
    this.withBytes(bytes, (pointer) =>
      this.check(this.module._nes_import_save(this.handle, pointer, bytes.length), 'Importing save'));
  }

  setCheats(cheats: readonly PrgCheat[]): boolean {
    const setCheats = this.module._nes_set_cheats;
    if (!setCheats) return false;
    const packed = new Uint8Array(cheats.length * 5);
    cheats.forEach((cheat, index) => {
      const offset = index * 5;
      packed[offset] = cheat.address & 0xff;
      packed[offset + 1] = cheat.address >> 8;
      packed[offset + 2] = cheat.value;
      packed[offset + 3] = cheat.compare ?? 0;
      packed[offset + 4] = cheat.compare == null ? 0 : 1;
    });
    this.withBytes(packed, (pointer) =>
      this.check(setCheats(this.handle, pointer, packed.length), 'Setting cheats'));
    return true;
  }

  setButton(player: NesPlayer, button: NesButton, pressed: boolean): void {
    this.check(this.module._nes_set_button(this.handle, player, button, pressed ? 1 : 0), 'Setting button');
  }

  setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    this.module._nes_set_audio_enabled &&
      this.check(this.module._nes_set_audio_enabled(this.handle, enabled ? 1 : 0), 'Setting audio output');
  }

  step(outputPixels = true): void {
    const stepNoVideo = this.module._nes_step_frame_no_video;
    if (!outputPixels && !stepNoVideo) {
      throw new Error('WASM core lacks the no-video API; rebuild it');
    }
    this.frameAvailable = false;
    this.check(outputPixels ? this.module._nes_step_frame(this.handle) : stepNoVideo(this.handle), 'Stepping frame');
    this.frameDirty = outputPixels;
    this.frameAvailable = outputPixels;
    if (this.audioEnabled) {
      this.check(this.module._nes_get_audio(this.handle, this.scratch, this.scratch + 4, this.scratch + 8), 'Getting audio');
      const audioPointer = this.module.HEAPU32[this.scratch >>> 2];
      const count = this.module.HEAPU32[(this.scratch + 4) >>> 2];
      const sampleRate = this.module.HEAPU32[(this.scratch + 8) >>> 2];
      this.onAudio?.({ sampleRate, samples: this.module.HEAPF32.subarray(audioPointer >>> 2, (audioPointer >>> 2) + count) });
    }
    if (this.hasBattery()) {
      this.check(this.module._nes_take_save_dirty(this.handle, this.scratch), 'Checking save');
      if (this.module.HEAPU32[this.scratch >>> 2]) this.onSaveDirty?.();
    }
  }

  /** 批次内输入保持不变；音频逐帧回调，存档变更在批次结束后合并通知。 */
  stepBatch(count: number, outputPixels = true): number {
    if (!Number.isInteger(count) || count < 1 || count > 16) throw new RangeError('Batch size must be 1..16');
    const stepNoVideo = this.module._nes_step_frames_no_video;
    if (!outputPixels && !stepNoVideo) throw new Error('WASM core lacks the no-video batch API; rebuild it');
    const status = outputPixels
      ? this.module._nes_step_frames(this.handle, count, this.batchAudio, count * SAMPLE_PER_FRAME, this.scratch)
      : stepNoVideo(this.handle, count, this.batchAudio, count * SAMPLE_PER_FRAME, this.scratch);
    const completed = this.module.HEAPU32[this.scratch >>> 2];
    if (completed) {
      this.frameDirty = outputPixels;
      this.frameAvailable = outputPixels;
    }
    if (this.audioEnabled) {
      for (let i = 0; i < completed; i += 1) {
        const start = (this.batchAudio >>> 2) + i * SAMPLE_PER_FRAME;
        this.onAudio?.({ sampleRate: SAMPLE_PER_SEC, samples: this.module.HEAPF32.subarray(start, start + SAMPLE_PER_FRAME) });
      }
    }
    if (completed && this.hasBattery()) {
      this.check(this.module._nes_take_save_dirty(this.handle, this.scratch), 'Checking save');
      if (this.module.HEAPU32[this.scratch >>> 2]) this.onSaveDirty?.();
    }
    this.check(status, 'Stepping frames');
    return completed;
  }

  getFrameMode(): NesFrameMode {
    return this.frameEncoder.getMode();
  }

  setFrameMode(mode: NesFrameMode): void {
    this.frameEncoder.setMode(mode);
  }

  requestKeyframe(): void {
    this.frameEncoder.requestKeyframe();
  }

  redraw(): void {
    if (!this.loaded || this.disposed || !this.onFrame) return;
    if (!this.frameAvailable) throw new Error('Current frame was stepped without pixel output');
    if (this.frameDirty) {
      this.check(this.module._nes_get_frame(this.handle, this.scratch, this.scratch + 4), 'Getting frame');
      const framePointer = this.module.HEAPU32[this.scratch >>> 2];
      const frameSize = this.module.HEAPU32[(this.scratch + 4) >>> 2];
      if (frameSize !== this.frame.length) throw new Error(`Unexpected frame size: ${frameSize}`);
      this.frame.set(this.module.HEAPU8.subarray(framePointer, framePointer + frameSize));
      this.frameDirty = false;
    }
    this.onFrame(this.frameEncoder.encode(this.frame));
  }

  setDebug(on: boolean): void {
    this.debug = on;
    this.statsStart = this.presentCount = this.simCount = 0;
  }

  setSpeed(multiplier: number): void {
    this.speed = Number.isFinite(multiplier) ? Math.max(0.25, multiplier) : 1;
    this.nextTime = 0;
  }

  start(): void {
    if (this.disposed || !this.loaded || !this.paused) return;
    this.paused = false;
    this.nextTime = this.statsStart = this.presentCount = this.simCount = 0;
    this.enterFrame();
  }

  pause(): void {
    this.paused = true;
    this.nextTime = 0;
    if (this.animation !== null) cancelAnimationFrame(this.animation);
    this.animation = null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.pause();
    this.disposed = true;
    this.module._free(this.scratch);
    this.module._free(this.batchAudio);
    this.module._nes_destroy(this.handle);
    this.onFrame = null;
    this.onAudio = null;
    this.onPresent = null;
    this.onStats = null;
    this.onSaveDirty = null;
    this.onError = null;
  }

  private enterFrame = (): void => {
    if (this.paused || this.disposed) return;
    try {
      const now = performance.now();
      let steps = 0;
      if (!this.nextTime) {
        this.nextTime = now + 1000 / (60 * this.speed);
        this.step();
        steps = 1;
      } else {
        const limit = catchUpLimit(this.speed);
        const started = now;
        const interval = 1000 / (60 * this.speed);
        const planned = Math.min(limit, Math.max(0, Math.ceil((now - this.nextTime) / interval)));
        while (now > this.nextTime && steps < limit) {
          if (steps > 0 && performance.now() - started >= CATCHUP_BUDGET_MS) break;
          const count = Math.min(2, planned - steps);
          if (count <= 0) break;
          this.stepBatch(count, steps + count === planned);
          this.nextTime += interval * count;
          steps += count;
        }
        if (steps > 0 && !this.frameAvailable) {
          this.step();
          this.nextTime += interval;
          steps += 1;
        }
      }
      if (this.frameAvailable && steps) this.redraw();
      else this.onPresent?.();
      if (this.debug) {
        if (!this.statsStart) this.statsStart = now;
        else {
          this.presentCount += 1;
          this.simCount += steps;
          const elapsed = now - this.statsStart;
          if (elapsed >= 500) {
            this.onStats?.({ presentFps: this.presentCount * 1000 / elapsed, simFps: this.simCount * 1000 / elapsed });
            this.statsStart = this.presentCount = this.simCount = 0;
          }
        }
      }
      this.animation = requestAnimationFrame(this.enterFrame);
    } catch (error) {
      this.pause();
      if (this.onError && error instanceof Error) this.onError(error);
      else throw error;
    }
  };
}
