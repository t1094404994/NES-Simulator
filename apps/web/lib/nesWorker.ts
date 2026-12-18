import { Nes, WasmNes, loadWasmModule, supportsWasmExceptions, type NesFrame } from 'nes-simulator';
import type { WorkerFrame, WorkerRequest, WorkerResponse } from './workerProtocol';

let nes: Nes | WasmNes | null = null;
let running = false;
let speed = 1;
let audioEnabled = true;
let nextTime = 0;
let audio = new Float32Array(16 * 735);
let audioCount = 0;
let dirtySave = false;
let hasChanges = false;
let frame: WorkerFrame | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let runGeneration = 0;

function send(message: WorkerResponse, transfer: Transferable[] = []): void {
  postMessage(message, { transfer });
}

function captureFrame(value: NesFrame): void {
  frame = value.keyframe
    ? { keyframe: true, rgba: value.rgba.slice(), tiles: [] }
    : { keyframe: false, rgba: null, tiles: value.tiles.map((tile) => ({ ...tile, rgba: tile.rgba.slice() })) };
}

async function load(rom: ArrayBuffer, core: 'js' | 'wasm'): Promise<void> {
  if (!nes) {
    if (core === 'wasm') {
      const path = supportsWasmExceptions() ? '/nes/nes-core-eh.mjs' : '/nes/nes-core.mjs';
      const module = await loadWasmModule(new URL(path, self.location.origin).href);
      nes = new WasmNes(module);
    } else if (core === 'js') {
      nes = new Nes();
    } else {
      throw new Error('Invalid Worker core');
    }
    nes.setAudioEnabled(audioEnabled);
    nes.onAudio = (value) => {
      audio.set(value.samples, audioCount);
      audioCount += value.samples.length;
    };
    nes.onFrame = captureFrame;
    nes.onSaveDirty = () => {
      hasChanges = true;
      dirtySave = true;
    };
  }
  const ok = nes.loadRom(rom);
  nextTime = 0;
  dirtySave = false;
  hasChanges = false;
  const battery = ok && nes.hasBattery();
  send({ type: 'loaded', ok, battery, save: battery ? nes.exportSave() : null });
}

function tick(request: Extract<WorkerRequest, { type: 'tick' }>): void {
  if (!nes) throw new Error('Worker emulator not loaded');
  audioCount = 0;
  frame = null;
  let steps = 0;
  const now = performance.now();
  const interval = 1000 / (60 * speed);
  if (request.advance && running) {
    if (!nextTime) {
      nextTime = now + interval;
      nes.step();
      steps = 1;
    } else {
      while (now > nextTime && steps < 16) {
        if (steps && performance.now() - now >= 14) break;
        const due = Math.min(16 - steps, Math.ceil((now - nextTime) / interval));
        const count = Math.min(due, 2);
        if (nes instanceof WasmNes) nes.stepBatch(count);
        else {
          for (let i = 0; i < count; i += 1) nes.step(i + 1 === count);
        }
        nextTime += interval * count;
        steps += count;
      }
    }
  }
  if (request.keyframe) nes.requestKeyframe();
  if (steps || request.redraw || request.keyframe) nes.redraw();
  if (!steps && !frame && !dirtySave && !request.redraw && !request.keyframe) return;
  const samples = audio.slice(0, audioCount);
  const save = dirtySave ? nes.exportSave() : null;
  runGeneration = request.generation ?? runGeneration;
  const result: WorkerResponse = { type: 'tick', steps, frame, audio: samples, save, generation: runGeneration };
  const transfer: Transferable[] = [samples.buffer];
  if (frame) {
    const output: WorkerFrame = frame;
    if (output.rgba) transfer.push(output.rgba.buffer);
    for (const tile of output.tiles) transfer.push(tile.rgba.buffer);
  }
  if (save) transfer.push(save.buffer);
  send(result, transfer);
  dirtySave = false;
}

function scheduleTick(delay = 0): void {
  if (!running || timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    if (!running || !nes) return;
    tick({ type: 'tick', advance: true, redraw: false, keyframe: false, generation: runGeneration });
    scheduleTick(nextTime ? Math.max(0, Math.min(8, nextTime - performance.now())) : 0);
  }, delay);
}

function stopTick(): void {
  running = false;
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

async function handle(request: WorkerRequest): Promise<void> {
  if (request.type === 'load') return load(request.rom, request.core);
  if (request.type === 'speed') {
    speed = Number.isFinite(request.speed) ? Math.max(0.25, request.speed) : 1;
    nextTime = 0;
    return;
  }
  if (request.type === 'audio') {
    audioEnabled = request.enabled;
    nes?.setAudioEnabled(audioEnabled);
    return;
  }
  if (request.type === 'dispose' && !nes) {
    send({ type: 'disposed', save: null });
    return;
  }
  if (!nes) throw new Error('Worker emulator not loaded');
  switch (request.type) {
    case 'tick': tick(request); break;
    case 'button': nes.setButton(request.player, request.button, request.pressed); break;
    case 'start':
      running = true;
      runGeneration = request.generation ?? runGeneration;
      nextTime = 0;
      scheduleTick();
      break;
    case 'pause': stopTick(); nextTime = 0; break;
    case 'import': nes.importSave(request.bytes); break;
    case 'exportState': send({ type: 'state', bytes: nes.exportState() }); break;
    case 'importState': nes.importState(request.bytes); break;
    case 'setCheats': send({ type: 'cheats', ok: nes.setCheats(request.cheats) }); break;
    case 'snapshot': send({ type: 'snapshot', save: hasChanges ? nes.exportSave() : null }); break;
    case 'dispose':
      stopTick();
      send({ type: 'disposed', save: hasChanges ? nes.exportSave() : null });
      nes.dispose();
      nes = null;
      break;
  }
}

let chain = Promise.resolve();
addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  chain = chain.then(() => handle(event.data)).catch((error: unknown) => {
    stopTick();
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  });
});
