import { execFileSync } from 'node:child_process';
import { Cpu } from '../../src/cpu';
import { CpuBus } from '../../src/cpuBus';

class TestBus extends CpuBus {
  bytes = new Uint8Array(65536);
  writes: string[] = [];

  override getValue(address: number): number {
    return this.bytes[address];
  }

  override setValue(address: number, value: number): void {
    this.bytes[address] = value;
    this.writes.push(`${address}:${value}`);
  }
}

type CpuRegisters = {
  regPc: number;
  regA: number;
  regX: number;
  regY: number;
  regSp: number;
  halted: boolean;
};

function instruction(cpu: Cpu): number {
  let cycles = 1;
  cpu.step();
  while (cpu.pendingCycles() !== 0) {
    cpu.step();
    cycles += 1;
  }
  return cycles;
}

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native CPU test executable path');
const actual = execFileSync(binary, { encoding: 'utf8' }).trim().split('\n');
const values = [0, 1, 0x7f, 0x80, 0xff, 0x32];
let index = 0;
for (let seed = 0; seed < 6; seed += 1) {
  for (let opcode = 0; opcode < 256; opcode += 1) {
    const bus = new TestBus();
    for (let i = 0; i < bus.bytes.length; i += 1) {
      bus.bytes[i] = (i * 17 + (i >>> 8) * 13 + seed * 23) & 0xff;
    }
    bus.bytes.set([
      0xa9, (seed & 1 ? 1 : 0) | (seed & 2 ? 0x40 : 0),
      0x48, 0x28, 0xa9, values[seed],
      0xa2, 0xfd - seed, 0x9a,
      0xa2, values[(seed + 2) % 6], 0xa0, values[(seed + 4) % 6],
      0x4c, 0xfd, 0x80,
    ], 0x8000);
    bus.bytes[0x80fd] = opcode;
    bus.bytes[0x80fe] = seed & 1 ? 0xff : 0x10;
    bus.bytes[0x80ff] = 0x40;
    bus.bytes[0xfffc] = 0;
    bus.bytes[0xfffd] = 0x80;
    const cpu = new Cpu();
    cpu.setCpuBus(bus);
    cpu.reset();
    for (let i = 0; i < 9; i += 1) instruction(cpu);
    const registers = cpu as unknown as CpuRegisters;
    if (registers.regPc !== 0x80fd) throw new Error('Invalid CPU test setup');
    bus.writes = [];
    const cycles = instruction(cpu);
    const expected = [
      seed, opcode, registers.regPc, registers.regA, registers.regX, registers.regY,
      registers.regSp, cpu.status, cycles, registers.halted ? 1 : 0, ...bus.writes,
    ].join(',');
    if (actual[index] !== expected) {
      throw new Error(`CPU mismatch for seed ${seed}, opcode 0x${opcode.toString(16).padStart(2, '0')}\nexpected: ${expected}\nactual:   ${actual[index]}`);
    }
    index += 1;
  }
}
if (index !== actual.length) throw new Error('Unexpected native CPU test output');
console.log(`CPU differential tests passed (${index} instruction cases).`);
