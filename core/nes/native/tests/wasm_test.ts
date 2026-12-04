import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { NesButton } from '../../src/controller';
import { Nes } from '../../src/nes';
import { loadWasmModule, WasmNes } from '../../src/wasm';

const roms = [
  'SuperMarioBros.nes', 'Soccer (JU).nes', 'castlevania-ii-simons-quest.nes',
  'ninja-gaiden.nes', 'snow-bros.nes', 'Contra.nes', 'metal-gear.nes', 'Jackal.nes',
  'hudsons-adventure-island-cn.nes', 'Final Fantasy III (J) [!].nes',
  'Ninja Gaiden II - The Dark Sword of Chaos (USA).nes',
  'Ninja Gaiden III - The Ancient Ship of Doom (USA).nes', 'double-dragon-ii-the-revenge.nes',
  'dq-cn.nes', 'ff3-cn.nes', 'super-mario-bros-3.nes', 'nekketsu-fighting-legend-cn.nes',
  'Balloon Fight (JU).nes', 'Geimos (J).nes', 'MagicalMathematics(C.A.I).nes', 'Super Mario Bros (J).nes',
];
const modulePath = '../../apps/web/public/nes/nes-core.mjs';
const module = await loadWasmModule(
  pathToFileURL(`${process.cwd()}/${modulePath}`).href,
  readFileSync('../../apps/web/public/nes/nes-core.wasm'),
);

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
  if (nes instanceof Nes) nes.setFrameMode('full');
  if (!nes.loadRom(rom)) throw new Error('Cannot load ROM');
}

if (process.argv.includes('--benchmark')) {
  for (const name of [roms[0], roms[7], roms[15]]) {
    const rom = readRom(name);
    const results: Record<string, number[]> = { js: [], wasm: [] };
    for (let run = 0; run < 5; run += 1) {
      for (const kind of run % 2 ? ['wasm', 'js'] : ['js', 'wasm']) {
        const nes = kind === 'js' ? new Nes() : new WasmNes(module);
        setup(nes, rom);
        nes.onFrame = () => {};
        nes.onAudio = () => {};
        for (let frame = 0; frame < 60; frame += 1) { buttons(nes, frame); nes.step(); nes.redraw(); }
        const start = performance.now();
        for (let frame = 0; frame < 180; frame += 1) { nes.step(); nes.redraw(); }
        results[kind].push(performance.now() - start);
        nes.dispose();
      }
    }
    const median = (values: number[]) => values.sort((a, b) => a - b)[2];
    const js = median(results.js), wasm = median(results.wasm);
    console.log(`${name}: JS ${js.toFixed(1)} ms, WASM ${wasm.toFixed(1)} ms, ${(js / wasm).toFixed(2)}x (180 frames, median of 5)`);
  }
} else {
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
  console.log(`WASM frame/audio differential passed (${roms.length} ROMs, 180 frames each); save roundtrip passed.`);
}
