import { NesButton } from './controller';
import { CATCHUP_BUDGET_MS, catchUpLimit, type NesAudioFrame, type NesFrame, type NesPlayer, type NesStats } from './nes';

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
  _nes_step_frame(handle: number): number;
  _nes_get_frame(handle: number, data: number, size: number): number;
  _nes_get_audio(handle: number, data: number, count: number, rate: number): number;
  _nes_last_error(handle: number): number;
  _nes_get_save_size(handle: number, size: number): number;
  _nes_export_save(handle: number, data: number, size: number): number;
  _nes_import_save(handle: number, data: number, size: number): number;
  _nes_take_save_dirty(handle: number, dirty: number): number;
}

type ModuleFactory = (options?: { wasmBinary?: Uint8Array }) => Promise<WasmModule>;

/** 加载 Emscripten 模块；URL 应指向同源的 nes-core.mjs。 */
export async function loadWasmModule(url: string, wasmBinary?: Uint8Array): Promise<WasmModule> {
  const moduleUrl = typeof window === 'undefined' ? url : new URL(url, window.location.href).href;
  const module: { default: ModuleFactory } = await import(/* webpackIgnore: true */ /* @vite-ignore */ moduleUrl);
  return module.default(wasmBinary ? { wasmBinary } : undefined);
}

/** 与 Web 宿主使用的 Nes 接口兼容，WASM 画面以整帧输出。 */
export class WasmNes {
  onFrame: ((frame: NesFrame) => void) | null = null;
  onAudio: ((audio: NesAudioFrame) => void) | null = null;
  onPresent: (() => void) | null = null;
  onStats: ((stats: NesStats) => void) | null = null;
  onSaveDirty: (() => void) | null = null;
  onError: ((error: Error) => void) | null = null;

  private readonly handle: number;
  private readonly scratch: number;
  private readonly frame = new Uint8ClampedArray(256 * 240 * 4);
  private loaded = false;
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
    this.handle = module._nes_create();
    if (!this.handle) throw new Error('Unable to allocate WASM emulator');
    this.scratch = module._malloc(12);
    if (!this.scratch) {
      module._nes_destroy(this.handle);
      throw new Error('Unable to allocate WASM scratch memory');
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
      return false;
    }
    this.check(status, 'Loading ROM');
    this.loaded = true;
    this.frame.fill(0);
    this.nextTime = 0;
    return true;
  }

  hasBattery(): boolean {
    const status = this.module._nes_get_save_size(this.handle, this.scratch);
    if (status === 4 || status === 5) return false;
    this.check(status, 'Getting save size');
    return true;
  }

  exportSave(): Uint8Array | null {
    if (!this.hasBattery()) return null;
    const size = this.module.HEAPU32[this.scratch >>> 2];
    const pointer = this.module._malloc(size);
    if (!pointer) throw new Error('Unable to allocate WASM save buffer');
    try {
      this.check(this.module._nes_export_save(this.handle, pointer, size), 'Exporting save');
      return this.module.HEAPU8.slice(pointer, pointer + size);
    } finally {
      this.module._free(pointer);
    }
  }

  importSave(bytes: Uint8Array): void {
    this.withBytes(bytes, (pointer) =>
      this.check(this.module._nes_import_save(this.handle, pointer, bytes.length), 'Importing save'));
  }

  setButton(player: NesPlayer, button: NesButton, pressed: boolean): void {
    this.check(this.module._nes_set_button(this.handle, player, button, pressed ? 1 : 0), 'Setting button');
  }

  step(): void {
    this.check(this.module._nes_step_frame(this.handle), 'Stepping frame');
    this.check(this.module._nes_get_frame(this.handle, this.scratch, this.scratch + 4), 'Getting frame');
    const framePointer = this.module.HEAPU32[this.scratch >>> 2];
    const frameSize = this.module.HEAPU32[(this.scratch + 4) >>> 2];
    if (frameSize !== this.frame.length) throw new Error(`Unexpected frame size: ${frameSize}`);
    this.frame.set(this.module.HEAPU8.subarray(framePointer, framePointer + frameSize));
    this.check(this.module._nes_get_audio(this.handle, this.scratch, this.scratch + 4, this.scratch + 8), 'Getting audio');
    const audioPointer = this.module.HEAPU32[this.scratch >>> 2];
    const count = this.module.HEAPU32[(this.scratch + 4) >>> 2];
    const sampleRate = this.module.HEAPU32[(this.scratch + 8) >>> 2];
    this.onAudio?.({ sampleRate, samples: this.module.HEAPF32.subarray(audioPointer >>> 2, (audioPointer >>> 2) + count) });
    if (this.hasBattery()) {
      this.check(this.module._nes_take_save_dirty(this.handle, this.scratch), 'Checking save');
      if (this.module.HEAPU32[this.scratch >>> 2]) this.onSaveDirty?.();
    }
  }

  requestKeyframe(): void {}

  redraw(): void {
    if (this.loaded && !this.disposed) {
      this.onFrame?.({ width: 256, height: 240, rgba: this.frame, keyframe: true, tiles: [] });
    }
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
        while (now > this.nextTime && steps < limit) {
          if (steps > 0 && performance.now() - started >= CATCHUP_BUDGET_MS) break;
          this.nextTime += 1000 / (60 * this.speed);
          this.step();
          steps += 1;
        }
      }
      if (steps) this.redraw();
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
