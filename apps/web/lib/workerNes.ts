import type { NesAudioFrame, NesButton, NesFrame, NesPlayer, NesStats } from 'nes-simulator';
import type { CoreKind } from './corePreference';
import type { WorkerFrame, WorkerRequest, WorkerResponse } from './workerProtocol';

export class WorkerNes {
  onFrame: ((frame: NesFrame) => void) | null = null;
  onAudio: ((audio: NesAudioFrame) => void) | null = null;
  onPresent: (() => void) | null = null;
  onStats: ((stats: NesStats) => void) | null = null;
  onSaveDirty: (() => void) | null = null;
  onError: ((error: Error) => void) | null = null;

  private readonly worker: Worker;
  private readonly core: CoreKind;
  private readonly rgba = new Uint8ClampedArray(256 * 240 * 4);
  private loaded = false;
  private battery = false;
  private save: Uint8Array | null = null;
  private paused = true;
  private closing = false;
  private resetting = false;
  private pending = false;
  private redrawPending = false;
  private keyframePending = false;
  private generation = 0;
  private tickGeneration = 0;
  private audioGeneration = 0;
  private tickAudioGeneration = 0;
  private animation: number | null = null;
  private debug = false;
  private statsStart = 0;
  private presentCount = 0;
  private simCount = 0;
  private loadResolve: ((ok: boolean) => void) | null = null;
  private loadReject: ((error: Error) => void) | null = null;
  private disposeResolve: ((save: Uint8Array | null) => void) | null = null;
  private disposeReject: ((error: Error) => void) | null = null;

  constructor(core: CoreKind) {
    this.core = core;
    this.worker = new Worker(new URL('./nesWorker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.receive(event.data);
    this.worker.onerror = (event) => this.fail(new Error(event.message || 'Worker failed'));
    this.worker.onmessageerror = () => this.fail(new Error('Invalid Worker message'));
  }

  private send(request: WorkerRequest, transfer: Transferable[] = []): void {
    this.worker.postMessage(request, transfer);
  }

  private fail(error: Error): void {
    this.pause();
    this.loadReject?.(error);
    this.loadResolve = this.loadReject = null;
    this.disposeReject?.(error);
    this.disposeResolve = this.disposeReject = null;
    if (this.closing) this.worker.terminate();
    else this.onError?.(error);
  }

  private receive(message: WorkerResponse): void {
    if (message.type === 'error') {
      this.fail(new Error(message.message));
      return;
    }
    if (message.type === 'loaded') {
      this.loaded = message.ok;
      this.battery = message.battery;
      this.save = message.save;
      this.resetting = false;
      this.loadResolve?.(message.ok);
      this.loadResolve = this.loadReject = null;
      return;
    }
    if (message.type === 'disposed') {
      this.worker.terminate();
      this.disposeResolve?.(message.save);
      this.disposeResolve = this.disposeReject = null;
      return;
    }
    if (message.type === 'snapshot') {
      if (message.save && !this.resetting) {
        this.save = message.save;
        this.onSaveDirty?.();
      }
      return;
    }
    this.pending = false;
    if (this.closing) return;
    if (!this.paused && this.tickAudioGeneration === this.audioGeneration && message.audio.length) {
      this.onAudio?.({ sampleRate: 44100, samples: message.audio });
    }
    if (message.save && !this.resetting) {
      this.save = message.save;
      this.onSaveDirty?.();
    }
    if (message.frame && this.tickGeneration === this.generation) {
      try { this.emitFrame(message.frame); } catch (error) {
        this.fail(error instanceof Error ? error : new Error(String(error)));
        return;
      }
    }
    else if (!message.frame) this.onPresent?.();
    if (this.debug) {
      const now = performance.now();
      if (!this.statsStart) this.statsStart = now;
      else {
        this.presentCount += 1;
        this.simCount += message.steps;
        const elapsed = now - this.statsStart;
        if (elapsed >= 500) {
          this.onStats?.({ presentFps: this.presentCount * 1000 / elapsed, simFps: this.simCount * 1000 / elapsed });
          this.statsStart = now;
          this.presentCount = this.simCount = 0;
        }
      }
    }
    if (this.redrawPending || this.keyframePending) this.requestTick(false);
  }

  private emitFrame(frame: WorkerFrame): void {
    if (frame.keyframe) {
      if (!frame.rgba || frame.rgba.length !== this.rgba.length) throw new Error('Invalid Worker frame');
      this.rgba.set(frame.rgba);
    } else {
      for (const tile of frame.tiles) {
        for (let row = 0; row < 8; row += 1) {
          this.rgba.set(tile.rgba.subarray(row * 32, (row + 1) * 32), ((tile.y * 8 + row) * 256 + tile.x * 8) * 4);
        }
      }
    }
    this.onFrame?.({ width: 256, height: 240, rgba: this.rgba, keyframe: frame.keyframe, tiles: frame.tiles });
  }

  private requestTick(advance: boolean): void {
    if (!this.loaded || this.pending || this.closing) return;
    this.pending = true;
    this.tickGeneration = this.generation;
    this.tickAudioGeneration = this.audioGeneration;
    this.send({ type: 'tick', advance, redraw: this.redrawPending, keyframe: this.keyframePending });
    this.redrawPending = this.keyframePending = false;
  }

  private enterFrame = (): void => {
    if (this.paused || this.closing) return;
    this.requestTick(true);
    this.animation = requestAnimationFrame(this.enterFrame);
  };

  loadRom(rom: ArrayBuffer): Promise<boolean> {
    if (this.loadResolve) return Promise.reject(new Error('Worker ROM load already pending'));
    this.loaded = false;
    this.generation += 1;
    return new Promise((resolve, reject) => {
      this.loadResolve = resolve;
      this.loadReject = reject;
      this.send({ type: 'load', rom, core: this.core }, [rom]);
    });
  }

  hasBattery(): boolean { return this.battery; }
  beginReset(): void { this.resetting = true; this.generation += 1; }
  exportSave(): Uint8Array | null { return this.save?.slice() ?? null; }
  importSave(bytes: Uint8Array): void {
    this.save = bytes.slice();
    this.send({ type: 'import', bytes: bytes.slice() });
  }
  setButton(player: NesPlayer, button: NesButton, pressed: boolean): void { this.send({ type: 'button', player, button, pressed }); }
  setSpeed(speed: number): void { this.send({ type: 'speed', speed }); }
  setDebug(debug: boolean): void { this.debug = debug; this.statsStart = this.presentCount = this.simCount = 0; }
  requestKeyframe(): void { this.generation += 1; this.keyframePending = true; }
  redraw(): void { this.redrawPending = true; this.requestTick(false); }
  start(): void {
    if (!this.loaded || !this.paused || this.closing) return;
    this.paused = false;
    this.send({ type: 'start' });
    this.enterFrame();
  }
  pause(): void {
    this.paused = true;
    this.audioGeneration += 1;
    if (this.animation !== null) cancelAnimationFrame(this.animation);
    this.animation = null;
    if (this.loaded && !this.closing) this.send({ type: 'pause' });
  }
  snapshot(): void { if (this.loaded && !this.closing) this.send({ type: 'snapshot' }); }
  finish(): Promise<Uint8Array | null> {
    this.pause();
    this.closing = true;
    return new Promise((resolve, reject) => {
      this.disposeResolve = resolve;
      this.disposeReject = reject;
      this.send({ type: 'dispose' });
    });
  }
  dispose(): void { void this.finish().catch((error: unknown) => this.onError?.(error instanceof Error ? error : new Error(String(error)))); }
}
