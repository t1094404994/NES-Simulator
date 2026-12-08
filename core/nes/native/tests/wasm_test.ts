import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { NesButton } from '../../src/controller';
import { FrameEncoder, Nes } from '../../src/nes';
import { loadWasmModule, supportsWasmExceptions, WasmNes, type WasmModule } from '../../src/wasm';
import type { NesFrame } from '../../src/nes';

const roms = [
  'SuperMarioBros.nes', 'Soccer (JU).nes', 'castlevania-ii-simons-quest.nes',
  'ninja-gaiden.nes', 'snow-bros.nes', 'Contra.nes', 'metal-gear.nes', 'Jackal.nes',
  'hudsons-adventure-island-cn.nes', 'Final Fantasy III (J) [!].nes',
  'Ninja Gaiden II - The Dark Sword of Chaos (USA).nes',
  'Ninja Gaiden III - The Ancient Ship of Doom (USA).nes', 'double-dragon-ii-the-revenge.nes',
  'dq-cn.nes', 'ff3-cn.nes', 'super-mario-bros-3.nes', 'nekketsu-fighting-legend-cn.nes',
  'Balloon Fight (JU).nes', 'Geimos (J).nes', 'MagicalMathematics(C.A.I).nes', 'Super Mario Bros (J).nes',
];
async function loadVariant(name: string): Promise<WasmModule> {
  const modulePath = `../../apps/web/public/nes/${name}`;
  return loadWasmModule(
    pathToFileURL(`${process.cwd()}/${modulePath}.mjs`).href,
    readFileSync(`${modulePath}.wasm`),
  );
}
const modules: Record<string, WasmModule> = { 'wasm-js': await loadVariant('nes-core') };
if (supportsWasmExceptions()) modules['wasm-native'] = await loadVariant('nes-core-eh');
else console.log('Native WASM exceptions unsupported; testing JS exception variant only.');
const validate = WebAssembly.validate;
try {
  WebAssembly.validate = () => false;
  if (supportsWasmExceptions()) throw new Error('Unsupported WASM exceptions were accepted');
} finally {
  WebAssembly.validate = validate;
}

function hash(bytes: ArrayLike<number>): number {
  let value = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) value = Math.imul(value ^ bytes[i], 16777619) >>> 0;
  return value;
}

function readRom(name: string): ArrayBuffer {
  return Uint8Array.from(readFileSync(`../../source/${name}`)).buffer;
}

function buttons(nes: Nes | WasmNes, frame: number): void {
  if (frame === 5 || frame === 7) nes.setButton(1, NesButton.START, frame === 5);
  if (frame === 12 || frame === 16) nes.setButton(1, NesButton.A, frame === 12);
}

function setup(nes: Nes | WasmNes, rom: ArrayBuffer): void {
  nes.setFrameMode('full');
  if (!nes.loadRom(rom)) throw new Error('Cannot load ROM');
}

if (process.argv.includes('--benchmark')) {
  for (const name of [roms[0], roms[7], roms[15]]) {
    const rom = readRom(name);
    for (const interval of [1, 16]) {
      const results: Record<string, number[]> = { js: [], ...Object.fromEntries(Object.keys(modules).map((key) => [key, []])) };
      if (interval === 16) {
        for (const key of Object.keys(modules)) results[`${key}-batch`] = [];
      }
      for (let run = 0; run < 5; run += 1) {
        const kinds = Object.keys(results);
        if (run % 2) kinds.reverse();
        for (const kind of kinds) {
          const batch = kind.endsWith('-batch');
          const moduleName = batch ? kind.slice(0, -6) : kind;
          const nes = kind === 'js' ? new Nes() : new WasmNes(modules[moduleName]);
          setup(nes, rom);
          nes.setFrameMode(interval === 1 ? 'full' : 'delta');
          nes.onFrame = () => {};
          nes.onAudio = () => {};
          for (let frame = 0; frame < 60; frame += 1) {
            buttons(nes, frame); nes.step(); if (frame % interval === 0) nes.redraw();
          }
          const start = performance.now();
          for (let frame = 0; frame < 180;) {
            const count = batch ? Math.min(2, 180 - frame) : 1;
            if (batch && nes instanceof WasmNes) nes.stepBatch(count);
            else nes.step();
            frame += count;
            if (frame % interval === 0 || frame === 180) nes.redraw();
          }
          results[kind].push(performance.now() - start);
          nes.dispose();
        }
      }
      const median = (values: number[]) => values.sort((a, b) => a - b)[2];
      const summary = Object.entries(results).map(([kind, values]) => `${kind} ${median(values).toFixed(1)} ms`).join(', ');
      console.log(`${name} (${interval} steps/present, ${interval === 1 ? 'full' : 'delta'}): ${summary} (180 frames, median of 5)`);
    }
  }
} else {
 const encoder = new FrameEncoder();
 const pixels = new Uint8ClampedArray(256 * 240 * 4);
 if (!encoder.encode(pixels).keyframe) throw new Error('First frame was not a keyframe');
 pixels.fill(255, 0, 256 * 120 * 4);
 const half = encoder.encode(pixels);
 if (half.keyframe || half.tiles.length !== 480) throw new Error('Half-frame delta threshold failed');
 pixels.fill(0);
 pixels[256 * 120 * 4] = 1;
 const overHalf = encoder.encode(pixels);
 if (!overHalf.keyframe || overHalf.tiles.length !== 0) throw new Error('Large delta did not become a keyframe');
 for (const [variant, module] of Object.entries(modules)) {
  for (const name of [roms[0], roms[7], roms[15]]) {
    const normal = new WasmNes(module);
    const noVideo = new WasmNes(module);
    const rom = readRom(name);
    setup(normal, rom); setup(noVideo, rom);
    let normalFrame = 0, noVideoFrame = 0, normalAudio = 0, noVideoAudio = 0;
    normal.onFrame = (value) => { normalFrame = hash(value.rgba); };
    noVideo.onFrame = (value) => { noVideoFrame = hash(value.rgba); };
    normal.onAudio = (value) => { normalAudio = hash(new Uint32Array(value.samples.buffer, value.samples.byteOffset, value.samples.length)); };
    noVideo.onAudio = (value) => { noVideoAudio = hash(new Uint32Array(value.samples.buffer, value.samples.byteOffset, value.samples.length)); };
    for (let frame = 0; frame < 96; frame += 1) {
      buttons(normal, frame); buttons(noVideo, frame);
      const present = frame % 16 === 15 || frame % 37 === 0;
      normal.step(); noVideo.step(present);
      if (normalAudio !== noVideoAudio) throw new Error(`${variant} ${name}: no-video audio mismatch at frame ${frame}`);
      if (present) {
        normal.redraw(); noVideo.redraw();
        if (normalFrame !== noVideoFrame) throw new Error(`${variant} ${name}: no-video frame mismatch at frame ${frame}`);
      } else if (frame === 1) {
        let rejected = false;
        try { noVideo.redraw(); } catch (error) {
          if (!(error instanceof Error) || !error.message.includes('without pixel output')) throw error;
          rejected = true;
        }
        if (!rejected) throw new Error('A WASM frame without pixels was presented');
      }
    }
    normal.dispose(); noVideo.dispose();
  }
  for (const count of [1, 2, 16]) {
    const single = new WasmNes(module);
    const batched = new WasmNes(module);
    const rom = readRom(roms[0]);
    setup(single, rom); setup(batched, rom);
    const singleAudio: number[] = [], batchAudio: number[] = [];
    single.onAudio = (value) => singleAudio.push(hash(new Uint32Array(value.samples.buffer, value.samples.byteOffset, value.samples.length)));
    batched.onAudio = (value) => batchAudio.push(hash(new Uint32Array(value.samples.buffer, value.samples.byteOffset, value.samples.length)));
    let singleFrame = 0, batchFrame = 0;
    single.onFrame = (value) => { singleFrame = hash(value.rgba); };
    batched.onFrame = (value) => { batchFrame = hash(value.rgba); };
    for (let i = 0; i < count; i += 1) single.step();
    if (batched.stepBatch(count) !== count) throw new Error('Wrong batch completion count');
    single.redraw(); batched.redraw();
    if (singleFrame !== batchFrame || JSON.stringify(singleAudio) !== JSON.stringify(batchAudio)) {
      throw new Error(`Batch frame/audio mismatch (${variant}, ${count} frames)`);
    }
    single.dispose(); batched.dispose();
  }
  for (const name of roms) {
    const js = new Nes();
    const wasm = new WasmNes(module);
    setup(js, readRom(name));
    setup(wasm, readRom(name));
    let jsFrame = 0, wasmFrame = 0, jsAudio = 0, wasmAudio = 0;
    js.onFrame = (frame) => { jsFrame = hash(frame.rgba); };
    wasm.onFrame = (frame) => { wasmFrame = hash(frame.rgba); };
    js.onAudio = (audio) => {
      if (audio.sampleRate !== 44100 || audio.samples.length !== 735) throw new Error('Unexpected JS audio shape');
      jsAudio = hash(new Uint32Array(audio.samples.buffer, audio.samples.byteOffset, audio.samples.length));
    };
    wasm.onAudio = (audio) => {
      if (audio.sampleRate !== 44100 || audio.samples.length !== 735) throw new Error('Unexpected WASM audio shape');
      wasmAudio = hash(new Uint32Array(audio.samples.buffer, audio.samples.byteOffset, audio.samples.length));
    };
    for (let frame = 0; frame < 180; frame += 1) {
      buttons(js, frame); buttons(wasm, frame);
      js.step(); js.redraw(); wasm.step(); wasm.redraw();
      if (jsFrame !== wasmFrame || jsAudio !== wasmAudio) {
        throw new Error(`${name} frame ${frame}: frame ${jsFrame}/${wasmFrame}, audio ${jsAudio}/${wasmAudio}`);
      }
    }
    js.dispose(); wasm.dispose();
  }

  let fetches = 0;
  const monitored = Object.create(module) as WasmModule;
  monitored._nes_get_frame = (...args) => {
    fetches += 1;
    return module._nes_get_frame(...args);
  };
  const jsDelta = new Nes();
  const wasmDelta = new WasmNes(monitored);
  const deltaRom = readRom(roms[0]);
  if (!jsDelta.loadRom(deltaRom) || !wasmDelta.loadRom(deltaRom)) throw new Error('Cannot load delta ROM');
  const images = [new Uint8ClampedArray(256 * 240 * 4), new Uint8ClampedArray(256 * 240 * 4)];
  const records: { keyframe: boolean; tiles: string; hash: number }[] = [];
  function collect(frame: NesFrame, index: number): void {
    const image = images[index];
    if (frame.keyframe) {
      image.set(frame.rgba);
    } else {
      for (const tile of frame.tiles) {
        for (let row = 0; row < 8; row += 1) {
          image.set(tile.rgba.subarray(row * 32, (row + 1) * 32), ((tile.y * 8 + row) * 256 + tile.x * 8) * 4);
        }
      }
    }
    if (hash(image) !== hash(frame.rgba)) throw new Error('Delta did not reconstruct frame');
    records[index] = { keyframe: frame.keyframe, tiles: frame.tiles.map((tile) => `${tile.x},${tile.y}`).join(';'), hash: hash(image) };
  }
  jsDelta.onFrame = (frame) => collect(frame, 0);
  wasmDelta.onFrame = (frame) => collect(frame, 1);
  let changedTiles = false;
  for (let frame = 0; frame < 120; frame += 1) {
    buttons(jsDelta, frame); buttons(wasmDelta, frame);
    jsDelta.step(); wasmDelta.step();
    if (frame === 2 && fetches !== 0) throw new Error('WASM fetched an intermediate frame');
    if (frame % 4 !== 3) continue;
    const before = fetches;
    jsDelta.redraw(); wasmDelta.redraw();
    if (fetches !== before + 1) throw new Error('WASM did not fetch exactly once per presentation');
    if (JSON.stringify(records[0]) !== JSON.stringify(records[1])) throw new Error(`Delta mismatch at frame ${frame}`);
    changedTiles ||= !records[1].keyframe && records[1].tiles.length > 0;
    if (frame === 3) {
      jsDelta.redraw(); wasmDelta.redraw();
      if (fetches !== before + 1 || records[1].keyframe || records[1].tiles) throw new Error('Unchanged redraw was not empty');
      jsDelta.requestKeyframe(); wasmDelta.requestKeyframe();
      jsDelta.redraw(); wasmDelta.redraw();
      if (!records[0].keyframe || !records[1].keyframe || fetches !== before + 1) throw new Error('Keyframe request failed');
    }
  }
  if (!changedTiles) throw new Error('No changed delta tiles were emitted');
  jsDelta.step(); wasmDelta.step();
  const allocationDuringFrame = module._malloc(module.HEAPU8.length + 1);
  if (!allocationDuringFrame) throw new Error('WASM memory growth failed');
  module._free(allocationDuringFrame);
  jsDelta.redraw(); wasmDelta.redraw();
  if (JSON.stringify(records[0]) !== JSON.stringify(records[1])) throw new Error('Delta mismatch after memory growth');
  jsDelta.setFrameMode('full'); wasmDelta.setFrameMode('full');
  jsDelta.redraw(); wasmDelta.redraw();
  if (!records[0].keyframe || !records[1].keyframe) throw new Error('Full frame mode failed');
  jsDelta.dispose(); wasmDelta.dispose();

  const badBankRom = new Uint8Array(16 + 32768);
  badBankRom.set([0x4e, 0x45, 0x53, 0x1a, 2, 0, 0x10]);
  let pos = 16 + 16384;
  for (const [address, bits] of [[0x8000, [0, 0, 0, 0, 0]], [0xe000, [0, 1, 1, 1, 0]]] as const) {
    for (const bit of bits) {
      badBankRom.set([0xa9, bit, 0x8d, address & 0xff, address >>> 8], pos);
      pos += 5;
    }
  }
  badBankRom.set([0, 0xc0], badBankRom.length - 4);
  const broken = new WasmNes(module);
  if (!broken.loadRom(badBankRom.buffer)) throw new Error('Cannot load exception test ROM');
  let diagnostic = '';
  try { broken.step(); } catch (error) { diagnostic = error instanceof Error ? error.message : String(error); }
  if (!diagnostic.includes('invalid cartridge PRG bank')) throw new Error(`Missing WASM exception diagnostic: ${diagnostic}`);
  broken.dispose();
  const delayed = badBankRom.slice();
  delayed.copyWithin(16 + 16384 + 5, 16 + 16384, pos);
  delayed.set([0xad, 0x02, 0x20, 0x10, 0xfb], 16 + 16384);
  const handle = module._nes_create();
  const romPointer = module._malloc(delayed.length);
  const audioPointer = module._malloc(2 * 735 * 4);
  const completedPointer = module._malloc(4);
  if (!handle || !romPointer || !audioPointer || !completedPointer) throw new Error('Batch test allocation failed');
  module.HEAPU8.set(delayed, romPointer);
  if (module._nes_load_rom(handle, romPointer, delayed.length) !== 0) throw new Error('Cannot load partial failure ROM');
  const batchStatus = module._nes_step_frames(handle, 2, audioPointer, 2 * 735, completedPointer);
  const completed = module.HEAPU32[completedPointer >>> 2];
  if (batchStatus !== 9 || completed !== 1) throw new Error(`Partial batch failure: status ${batchStatus}, completed ${completed}`);
  module._free(completedPointer); module._free(audioPointer); module._free(romPointer); module._nes_destroy(handle);

  const rom = new Uint8Array(16 + 16384);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 1, 0, 2]);
  rom.set([0xa9, 0x5a, 0x8d, 0x00, 0x60, 0x4c, 0x05, 0x80], 16);
  rom.set([0x00, 0x80], rom.length - 4);
  const first = new WasmNes(module);
  if (first.loadRom(new ArrayBuffer(0))) throw new Error('Empty ROM was accepted');
  setup(first, rom.buffer);
  let dirty = 0;
  first.onSaveDirty = () => { dirty += 1; };
  first.step();
  first.step();
  const saved = first.exportSave();
  if (dirty !== 1 || !saved || saved.length !== 8192 || saved[0] !== 0x5a) throw new Error('WASM save write failed');
  first.dispose();
  const second = new WasmNes(module);
  setup(second, rom.buffer);
  second.importSave(saved);
  if (second.exportSave()?.[0] !== 0x5a) throw new Error('WASM save roundtrip failed');
  const allocation = module._malloc(module.HEAPU8.length + 1);
  if (!allocation) throw new Error('WASM memory growth failed');
  module._free(allocation);
  if (second.exportSave()?.[0] !== 0x5a) throw new Error('WASM save failed after memory growth');
  let rejected = false;
  try { second.importSave(saved.subarray(1)); } catch { rejected = true; }
  if (!rejected) throw new Error('Invalid WASM save size was accepted');
  second.dispose();
  console.log(`${variant}: WASM frame/audio and delta differential passed (${roms.length} ROMs, 180 frames each); save roundtrip passed.`);
 }
}
