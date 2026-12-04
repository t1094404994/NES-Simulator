import { execFileSync } from 'node:child_process';
import { Apu } from '../../src/apu';
import { Cpu } from '../../src/cpu';
import { CpuBus } from '../../src/cpuBus';

class TestBus extends CpuBus {
  cycle = 0;
  hash = 2166136261;
  override getValue(address: number): number {
    const value = (address * 37 + (address >>> 8) * 19) & 0xff;
    this.hash = Math.imul(this.hash ^ ((address << 8) | value), 16777619) >>> 0;
    return value;
  }
  override setValue(_address: number, _value: number): void {}
  override getCpuCycleFrame(): number { return this.cycle; }
}

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native APU test executable path');
const actual = execFileSync(binary, { encoding: 'utf8' }).trim().split('\n');
let line = 0;
let totalNonzero = 0;
for (let mode = 0; mode < 3; mode += 1) {
  const bus = new TestBus();
  const cpu = new Cpu();
  cpu.setCpuBus(bus); bus.setCpu(cpu); cpu.reset();
  bus.hash = 2166136261;
  const apu = new Apu();
  apu.setCpuBus(bus); apu.reset();
  const write = (reg: number, value: number) => apu.setData(reg, value);
  write(0x15, 0x1f); write(0x17, mode === 0 ? 0 : 0xc0);
  write(0, 0x9f); write(1, 0x8a); write(2, 0x40); write(3, 0x21);
  write(4, 0x5b); write(5, 0x91); write(6, 0x66); write(7, 0x39);
  write(8, 0xbf); write(10, 0x50); write(11, 0x28);
  write(12, 0x1c); write(14, 0x83); write(15, 0x30);
  write(0x10, mode === 2 ? 0xc3 : 0x43);
  write(0x11, 0x2a); write(0x12, 0xff); write(0x13, 0x04);
  let statusHash = 2166136261;
  const readStatus = () => { statusHash = Math.imul(statusHash ^ apu.read4015(), 16777619) >>> 0; };
  for (let frame = 0; frame < 8; frame += 1) {
    bus.cycle = 1000; write(0, frame & 1 ? 0x2e : 0x9f);
    bus.cycle = 3600; if (frame === 2) write(0x15, 0x1d);
    bus.cycle = 7000; apu.step(bus.cycle);
    bus.cycle = 9000; write(14, frame & 1 ? 0x05 : 0x83); readStatus();
    bus.cycle = 11000; if (frame === 3) write(0x17, 0x80);
    bus.cycle = 14000; apu.step(bus.cycle);
    bus.cycle = 21000; apu.step(bus.cycle);
    bus.cycle = 28000; apu.step(bus.cycle);
    readStatus();
    apu.finish();
    const samples = Float32Array.from(apu.seqDataArr);
    const bits = new Uint32Array(samples.buffer);
    let sampleHash = 2166136261;
    let nonzero = 0;
    for (let i = 0; i < samples.length; i += 1) {
      sampleHash = Math.imul(sampleHash ^ bits[i], 16777619) >>> 0;
      if (samples[i] !== 0) nonzero += 1;
    }
    totalNonzero += nonzero;
    const expected = [mode, frame, sampleHash, nonzero, statusHash, bus.hash].join(',');
    if (actual[line] !== expected) {
      throw new Error(`APU mismatch: scenario ${mode}, frame ${frame}\nexpected: ${expected}\nactual:   ${actual[line]}`);
    }
    line += 1;
    if (frame === 4) apu.reset();
  }
}
if (line !== actual.length || totalNonzero === 0) throw new Error('Invalid native APU test output');
console.log(`APU differential tests passed (${line} audio frames).`);
