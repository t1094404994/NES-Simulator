import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { NesButton } from '../src/controller';
import { FrameEncoder, Nes } from '../src/nes';
import { forEachTileRun } from '../src/screen';

const roms = ['SuperMarioBros.nes', 'Jackal.nes', 'super-mario-bros-3.nes'];
const readRom = (name: string): ArrayBuffer =>
  Uint8Array.from(readFileSync(`../../source/${name}`)).buffer;

function setup(rom: ArrayBuffer): Nes {
  const nes = new Nes();
  nes.setFrameMode('full');
  if (!nes.loadRom(rom)) throw new Error('Cannot load ROM');
  return nes;
}

function buttons(nes: Nes, frame: number): void {
  if (frame === 5 || frame === 7) nes.setButton(1, NesButton.START, frame === 5);
  if (frame === 12 || frame === 16) nes.setButton(1, NesButton.A, frame === 12);
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function testEncoder(): void {
  const encoded = new Uint8ClampedArray(256 * 240 * 4);
  const encoder = new FrameEncoder();
  encoder.encode(encoded);
  encoded[0] = encoded[32] = encoded[64] = 1;
  const delta = encoder.encode(encoded);
  const runs: number[] = [];
  forEachTileRun(delta.tiles, (_start, count) => { runs.push(count); });
  if (delta.keyframe || delta.tiles.length !== 3 || runs.length !== 1 || runs[0] !== 3) {
    throw new Error('Contiguous dirty tile merge failed');
  }
  for (let tile = 0; tile < 481; tile += 1) {
    const x = tile % 32;
    const y = Math.floor(tile / 32);
    const offset = (y * 8 * 256 + x * 8) * 4;
    encoded[offset] = (encoded[offset] + 1) & 0xff;
  }
  if (!encoder.encode(encoded).keyframe) throw new Error('Large delta did not become a keyframe');
  if (encoder.encode(encoded).tiles.length !== 0) throw new Error('Keyframe hashes were not retained');
}

if (process.argv.includes('--benchmark')) {
  for (const name of roms) {
    const rom = readRom(name);
    for (const interval of [4, 16]) {
      const results: number[][] = [[], []];
      for (let run = 0; run < 5; run += 1) {
        for (const skip of run % 2 ? [true, false] : [false, true]) {
          const nes = setup(rom);
          nes.setFrameMode('delta');
          nes.onFrame = () => {};
          nes.onAudio = () => {};
          for (let i = 0; i < 64; i += 1) {
            const present = i % interval === interval - 1;
            nes.step(!skip || present);
            if (present) nes.redraw();
          }
          const start = performance.now();
          for (let i = 0; i < 192; i += 1) {
            const present = i % interval === interval - 1;
            nes.step(!skip || present);
            if (present) nes.redraw();
          }
          results[skip ? 1 : 0].push(performance.now() - start);
          nes.dispose();
        }
      }
      const [normal, noVideo] = results.map((values) => values.sort((a, b) => a - b)[2]);
      console.log(
        `${name}, ${interval} steps/present: normal ${normal.toFixed(1)} ms, ` +
        `no-video ${noVideo.toFixed(1)} ms, ${(normal / noVideo).toFixed(2)}x`,
      );
    }
  }
} else {
  testEncoder();
  for (const name of roms) {
    const normal = setup(readRom(name));
    const fast = setup(readRom(name));
    let normalPixels = new Uint8Array();
    let fastPixels = new Uint8Array();
    let normalAudio = new Uint8Array();
    let fastAudio = new Uint8Array();
    normal.onFrame = (frame) => { normalPixels = new Uint8Array(frame.rgba.slice().buffer); };
    fast.onFrame = (frame) => { fastPixels = new Uint8Array(frame.rgba.slice().buffer); };
    normal.onAudio = (audio) => { normalAudio = new Uint8Array(audio.samples.slice().buffer); };
    fast.onAudio = (audio) => { fastAudio = new Uint8Array(audio.samples.slice().buffer); };
    for (let frame = 0; frame < 192; frame += 1) {
      buttons(normal, frame);
      buttons(fast, frame);
      const present = frame % 16 === 15 || frame % 37 === 0;
      normal.step();
      fast.step(present);
      if (!equal(normalAudio, fastAudio)) throw new Error(`${name}: audio mismatch at frame ${frame}`);
      if (present) {
        normal.redraw();
        fast.redraw();
        if (!equal(normalPixels, fastPixels)) throw new Error(`${name}: pixels mismatch at frame ${frame}`);
      } else if (frame === 1) {
        let rejected = false;
        try { fast.redraw(); } catch (error) {
          if (!(error instanceof Error) || !error.message.includes('without pixel output')) throw error;
          rejected = true;
        }
        if (!rejected) throw new Error('A frame without pixels was presented');
      }
    }
    fast.setAudioEnabled(false);
    for (let frame = 0; frame < 8; frame += 1) {
      normal.step();
      fast.step(frame === 7);
    }
    fast.setAudioEnabled(true);
    normal.step();
    fast.step();
    normal.redraw();
    fast.redraw();
    if (!equal(normalAudio, fastAudio)) throw new Error(`${name}: muted-state audio mismatch`);
    if (!equal(normalPixels, fastPixels)) throw new Error(`${name}: muted-state pixel mismatch`);
    normal.dispose();
    fast.dispose();
    console.log(`${name}: no-video and muted-audio differential passed`);
  }
}
