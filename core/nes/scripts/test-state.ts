import assert from 'node:assert/strict';
import { decodeMachineState } from '../src/machineState';
import { Nes } from '../src/nes';

function nrom(): Uint8Array {
  const rom = new Uint8Array(16 + 16384);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 1, 0], 0);
  rom[16] = 0xa9;
  rom[17] = 0x42;
  rom[18] = 0x85;
  rom[19] = 0x00;
  rom[20] = 0x4c;
  rom[21] = 0x00;
  rom[22] = 0x80;
  rom[16 + 0x3ffc] = 0x00;
  rom[16 + 0x3ffd] = 0x80;
  return rom;
}

const rom = nrom();
const first = new Nes();
assert.equal(first.loadRom(rom.buffer.slice(0)), true);
for (let i = 0; i < 8; i += 1) first.step();
const saved = first.exportState();
const again = first.exportState();
assert.deepEqual(again, saved);

const second = new Nes();
assert.equal(second.loadRom(rom.buffer.slice(0)), true);
second.importState(saved);
const restored = decodeMachineState(second.exportState());
assert.equal(restored.ram[0], 0x42);
assert.equal(restored.cpu.a, 0x42);

const third = new Nes();
third.loadRom(rom.buffer.slice(0));
third.importState(saved);
for (let i = 0; i < 2; i += 1) third.step();
const continued = third.exportState();
assert.equal(continued.length, saved.length);

let rejected = false;
try {
  const other = nrom();
  other[17] = 0x43;
  const mismatch = new Nes();
  mismatch.loadRom(other.buffer.slice(0));
  mismatch.importState(saved);
} catch {
  rejected = true;
}
assert.equal(rejected, true);
console.log('machine state roundtrip passed');
