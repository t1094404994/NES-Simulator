import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { NesButton } from '../src/controller';
import { Nes } from '../src/nes';

const roms = ['SuperMarioBros.nes', 'Jackal.nes', 'super-mario-bros-3.nes'];
const readRom = (name: string): ArrayBuffer => Uint8Array.from(readFileSync(`../../source/${name}`)).buffer;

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
      console.log(`${name}, ${interval} steps/present: normal ${normal.toFixed(1)} ms, no-video ${noVideo.toFixed(1)} ms, ${(normal / noVideo).toFixed(2)}x (192 frames, median of 5)`);
    }
  }
} else {
  for (const name of roms) {
    const rom = readRom(name);
    const normal = setup(rom);
    const noVideo = setup(rom);
    let normalPixels = new Uint8Array(0), noVideoPixels = new Uint8Array(0);
    let normalAudio = new Uint8Array(0), noVideoAudio = new Uint8Array(0);
    normal.onFrame = (frame) => { normalPixels = new Uint8Array(frame.rgba.slice().buffer); };
    noVideo.onFrame = (frame) => { noVideoPixels = new Uint8Array(frame.rgba.slice().buffer); };
    normal.onAudio = (audio) => { normalAudio = new Uint8Array(audio.samples.slice().buffer); };
    noVideo.onAudio = (audio) => { noVideoAudio = new Uint8Array(audio.samples.slice().buffer); };
    for (let frame = 0; frame < 192; frame += 1) {
      buttons(normal, frame); buttons(noVideo, frame);
      const present = frame % 16 === 15 || frame % 37 === 0;
      normal.step(); noVideo.step(present);
      if (!equal(normalAudio, noVideoAudio)) throw new Error(`${name}: audio mismatch at frame ${frame}`);
      if (present) {
        normal.redraw(); noVideo.redraw();
        if (!equal(normalPixels, noVideoPixels)) throw new Error(`${name}: pixels mismatch at frame ${frame}`);
      } else if (frame === 1) {
        let rejected = false;
        try { noVideo.redraw(); } catch (error) {
          if (!(error instanceof Error) || !error.message.includes('without pixel output')) throw error;
          rejected = true;
        }
        if (!rejected) throw new Error('A frame without pixels was presented');
      }
    }
    normal.dispose(); noVideo.dispose();
    console.log(`${name}: no-video frame/audio differential passed`);
  }
}
