import { readFileSync } from 'node:fs';
import { FrameEncoder, Nes } from '../src/nes';
import { NesButton } from '../src/controller';
import { forEachTileRun } from '../src/screen';

const names = ['SuperMarioBros.nes', 'Jackal.nes', 'super-mario-bros-3.nes'];

function rom(name: string): ArrayBuffer {
  return Uint8Array.from(readFileSync(`../../source/${name}`)).buffer;
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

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
  encoded[(y * 8 * 256 + x * 8) * 4] = (encoded[(y * 8 * 256 + x * 8) * 4] + 1) & 0xff;
}
if (!encoder.encode(encoded).keyframe) throw new Error('Large delta did not become a keyframe');
if (encoder.encode(encoded).tiles.length !== 0) throw new Error('Keyframe hashes were not retained');

for (const name of names) {
  const normal = new Nes();
  const fast = new Nes();
  const bytes = rom(name);
  if (!normal.loadRom(bytes) || !fast.loadRom(bytes.slice(0))) throw new Error(`Cannot load ${name}`);
  normal.setFrameMode('full');
  fast.setFrameMode('full');
  let normalPixels = new Uint8Array();
  let fastPixels = new Uint8Array();
  let normalAudio = new Uint8Array();
  let fastAudio = new Uint8Array();
  normal.onFrame = (frame) => { normalPixels = new Uint8Array(frame.rgba.slice().buffer); };
  fast.onFrame = (frame) => { fastPixels = new Uint8Array(frame.rgba.slice().buffer); };
  normal.onAudio = (audio) => { normalAudio = new Uint8Array(audio.samples.slice().buffer); };
  fast.onAudio = (audio) => { fastAudio = new Uint8Array(audio.samples.slice().buffer); };

  for (let frame = 0; frame < 96; frame += 1) {
    const pressed = frame === 5 || frame === 12;
    const button = frame < 8 ? NesButton.START : NesButton.A;
    normal.setButton(1, button, pressed);
    fast.setButton(1, button, pressed);
    const present = frame % 16 === 15 || frame % 37 === 0;
    normal.step();
    fast.step(present);
    if (present) {
      normal.redraw();
      fast.redraw();
      if (!equal(normalPixels, fastPixels)) throw new Error(`${name}: pixel mismatch at frame ${frame}`);
      if (!equal(normalAudio, fastAudio)) throw new Error(`${name}: audio mismatch at frame ${frame}`);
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
