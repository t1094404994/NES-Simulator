import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { NesButton } from '../../src/controller';
import { Nes } from '../../src/nes';

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native C ABI game test executable path');
const roms = [
  '../../source/SuperMarioBros.nes', '../../source/Soccer (JU).nes',
  '../../source/castlevania-ii-simons-quest.nes', '../../source/ninja-gaiden.nes',
  '../../source/snow-bros.nes',
  '../../source/Contra.nes', '../../source/metal-gear.nes',
  '../../source/Jackal.nes', '../../source/hudsons-adventure-island-cn.nes',
  '../../source/Final Fantasy III (J) [!].nes',
  '../../source/Ninja Gaiden II - The Dark Sword of Chaos (USA).nes',
  '../../source/Ninja Gaiden III - The Ancient Ship of Doom (USA).nes',
  '../../source/double-dragon-ii-the-revenge.nes', '../../source/dq-cn.nes',
  '../../source/ff3-cn.nes', '../../source/super-mario-bros-3.nes',
  '../../source/nekketsu-fighting-legend-cn.nes',
  '../../source/Balloon Fight (JU).nes', '../../source/Geimos (J).nes',
  '../../source/MagicalMathematics(C.A.I).nes', '../../source/Super Mario Bros (J).nes',
];
const actual = execFileSync(binary, roms, { encoding: 'utf8' }).trim().split('\n');
let line = 0;
for (let index = 0; index < roms.length; index += 1) {
  const nes = new Nes();
  nes.setFrameMode('full');
  let frameHash = 0;
  let audioHash = 0;
  nes.onFrame = (frame) => {
    if (frame.rgba.length !== 256 * 240 * 4) throw new Error('Unexpected frame size');
    frameHash = 2166136261;
    for (const value of frame.rgba) frameHash = Math.imul(frameHash ^ value, 16777619) >>> 0;
  };
  nes.onAudio = (audio) => {
    if (audio.sampleRate !== 44100 || audio.samples.length !== 735) throw new Error('Unexpected audio shape');
    const bits = new Uint32Array(audio.samples.buffer, audio.samples.byteOffset, audio.samples.length);
    audioHash = 2166136261;
    for (const value of bits) audioHash = Math.imul(audioHash ^ value, 16777619) >>> 0;
  };
  if (!nes.loadRom(Uint8Array.from(readFileSync(roms[index])).buffer)) throw new Error(`Invalid ROM: ${roms[index]}`);
  for (let frame = 0; frame < 180; frame += 1) {
    if (frame === 5) nes.setButton(1, NesButton.START, true);
    if (frame === 7) nes.setButton(1, NesButton.START, false);
    if (frame === 12) nes.setButton(1, NesButton.A, true);
    if (frame === 16) nes.setButton(1, NesButton.A, false);
    nes.step();
    nes.redraw();
    const expected = [index, frame, frameHash, audioHash].join(',');
    if (actual[line] !== expected) {
      throw new Error(`C ABI game mismatch: ${roms[index]}, frame ${frame}\nexpected: ${expected}\nactual:   ${actual[line]}`);
    }
    line += 1;
  }
  nes.dispose();
}
if (line !== actual.length) throw new Error('Unexpected native C ABI game test output');
console.log(`C ABI frame/audio differential passed (${roms.length} ROMs, 180 frames each).`);
