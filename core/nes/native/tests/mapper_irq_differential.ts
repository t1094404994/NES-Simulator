import { execFileSync } from 'node:child_process';
import { unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Nes } from '../../src/nes';

const binary = process.argv[2];
const directory = process.argv[3];
if (!binary || !directory) throw new Error('Expected native executable and temporary directory');

function romFor(mapper: number): Buffer {
  const prgSize = 4 * 16384;
  const rom = Buffer.alloc(16 + prgSize, 0xea);
  rom.fill(0, 0, 16);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 4, 0, (mapper & 15) << 4, mapper & 0xf0]);
  const program: number[] = [0x78];
  const write = (address: number, value: number) => {
    program.push(0xa9, value, 0x8d, address & 255, address >> 8);
  };
  if (mapper === 16) {
    write(0x6000, 3); write(0x800b, 64); write(0x800c, 0); write(0x800a, 1);
  } else if (mapper === 23 || mapper === 25) {
    write(0xb000, 3); write(0xf000, 0x0f);
    write(mapper === 23 ? 0xf002 : 0xf001, 0x0f);
    write(mapper === 23 ? 0xf001 : 0xf002, 6);
  } else {
    const command = (reg: number, value: number) => { write(0x8000, reg); write(0xa000, value); };
    command(0, 3); command(14, 64); command(15, 0); command(13, 0x81);
  }
  program.push(0x58);
  const loop = 0xe000 + program.length;
  program.push(0x4c, loop & 255, loop >> 8);
  const base = 16 + prgSize - 8192;
  rom.set(program, base);
  const handler: number[] = [];
  const handlerWrite = (address: number, value: number) => {
    handler.push(0xa9, value, 0x8d, address & 255, address >> 8);
  };
  if (mapper === 16) handlerWrite(0x800a, 0);
  else if (mapper === 23 || mapper === 25) handlerWrite(0xf003, 0);
  else { handlerWrite(0x8000, 13); handlerWrite(0xa000, 0); }
  handlerWrite(0x2006, 0x3f); handlerWrite(0x2006, 0);
  handlerWrite(0x2007, 0x16);
  handler.push(0x40);
  rom.set(handler, base + 0x80);
  rom.set([0x00, 0xe0, 0x00, 0xe0, 0x80, 0xe0], 16 + prgSize - 6);
  return rom;
}

const paths = [16, 23, 25, 69].map((mapper) => join(directory, `mapper-${mapper}.nes`));
try {
  paths.forEach((path, index) => writeFileSync(path, romFor([16, 23, 25, 69][index])));
  const actual = execFileSync(binary, paths, { encoding: 'utf8' }).trim().split('\n');
  let line = 0;
  for (let index = 0; index < paths.length; index += 1) {
    const nes = new Nes();
    nes.setFrameMode('full');
    let frameHash = 0, audioHash = 0;
    let lastPixel = '';
    nes.onFrame = (frame) => {
      frameHash = 2166136261;
      for (const value of frame.rgba) frameHash = Math.imul(frameHash ^ value, 16777619) >>> 0;
      lastPixel = Array.from(frame.rgba.subarray(frame.rgba.length - 4)).join(',');
    };
    nes.onAudio = (audio) => {
      const bits = new Uint32Array(audio.samples.buffer, audio.samples.byteOffset, audio.samples.length);
      audioHash = 2166136261;
      for (const value of bits) audioHash = Math.imul(audioHash ^ value, 16777619) >>> 0;
    };
    if (!nes.loadRom(Uint8Array.from(romFor([16, 23, 25, 69][index])).buffer)) {
      throw new Error(`Cannot load synthetic ROM ${paths[index]}`);
    }
    for (let frame = 0; frame < 180; frame += 1) {
      nes.step();
      nes.redraw();
      const expected = [index, frame, frameHash, audioHash].join(',');
      if (actual[line++] !== expected) throw new Error(`Mapper ${paths[index]} mismatch at frame ${frame}`);
    }
    if (lastPixel !== '216,40,0,255') throw new Error(`Mapper ${paths[index]} IRQ handler did not update palette: ${lastPixel}`);
    nes.dispose();
  }
  if (line !== actual.length) throw new Error('Unexpected native mapper test output');
  console.log('Synthetic mapper IRQ frame/audio differential passed (4 ROMs, 180 frames each).');
} finally {
  for (const path of paths) {
    try { unlinkSync(path); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}
