import { Nes, WasmNes, loadWasmModule, supportsWasmExceptions, type NesFrame } from 'nes-simulator';
import type { WorkerFrame, WorkerRequest, WorkerResponse } from './workerProtocol';

let nes: Nes | WasmNes | null = null;
let running = false;
let speed = 1;
let nextTime = 0;
let audio = new Float32Array(16 * 735);
let audioCount = 0;
let dirtySave: Uint8Array | null = null;
let hasChanges = false;
let frame: WorkerFrame | null = null;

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
    nes.onAudio = (value) => {
      audio.set(value.samples, audioCount);
      audioCount += value.samples.length;
    };
    nes.onFrame = captureFrame;
    nes.onSaveDirty = () => {
      hasChanges = true;
      dirtySave = nes?.exportSave() ?? null;
    };
  }
  const ok = nes.loadRom(rom);
  nextTime = 0;
  dirtySave = null;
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
        const count = nes instanceof WasmNes ? Math.min(2, due) : 1;
        if (nes instanceof WasmNes) nes.stepBatch(count);
        else nes.step();
        nextTime += interval * count;
        steps += count;
      }
    }
  }
  if (request.keyframe) nes.requestKeyframe();
  if (steps || request.redraw || request.keyframe) nes.redraw();
  const samples = audio.slice(0, audioCount);
  const result: WorkerResponse = { type: 'tick', steps, frame, audio: samples, save: dirtySave };
  const transfer: Transferable[] = [samples.buffer];
  if (frame) {
    const output: WorkerFrame = frame;
    if (output.rgba) transfer.push(output.rgba.buffer);
    for (const tile of output.tiles) transfer.push(tile.rgba.buffer);
  }
  if (dirtySave) transfer.push(dirtySave.buffer);
  dirtySave = null;
  send(result, transfer);
}

async function handle(request: WorkerRequest): Promise<void> {
  if (request.type === 'load') return load(request.rom, request.core);
  if (request.type === 'speed') {
    speed = Number.isFinite(request.speed) ? Math.max(0.25, request.speed) : 1;
    nextTime = 0;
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
    case 'start': running = true; nextTime = 0; break;
    case 'pause': running = false; nextTime = 0; break;
    case 'import': nes.importSave(request.bytes); break;
    case 'snapshot': send({ type: 'snapshot', save: hasChanges ? nes.exportSave() : null }); break;
    case 'dispose':
      send({ type: 'disposed', save: hasChanges ? nes.exportSave() : null });
      nes.dispose();
      nes = null;
      break;
  }
}

let chain = Promise.resolve();
addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  chain = chain.then(() => handle(event.data)).catch((error: unknown) => {
    running = false;
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  });
});
