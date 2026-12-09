import { execFileSync } from 'node:child_process';
import { deepStrictEqual } from 'node:assert/strict';
import { CartridgeReader } from '../../src/cartridge';
import { Cpu } from '../../src/cpu';
import { CpuBus } from '../../src/cpuBus';
import { Ppu } from '../../src/ppu';
import { PpuBus } from '../../src/ppuBus';

class CpuMemory extends CpuBus {
  bytes = new Uint8Array(65536);
  hash = 2166136261;
  override getValue(address: number): number { return this.bytes[address]; }
  override setValue(address: number, value: number): void {
    this.hash = Math.imul(this.hash ^ ((address << 8) | value), 16777619) >>> 0;
    this.bytes[address] = value;
  }
}

type CpuRegisters = { regPc: number; regSp: number };

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native PPU test executable path');
const actual = execFileSync(binary, { encoding: 'utf8' }).trim().split('\n');
let line = 0;
for (let mode = 0; mode < 3; mode += 1) {
  const rom = new Uint8Array(16 + 16384);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 1, 0, 1]);
  const cart = new CartridgeReader();
  if (!cart.resetData(rom.buffer)) throw new Error('Invalid PPU test ROM');
  const bus = new PpuBus();
  bus.setCartridgeReader(cart);
  const memory = new CpuMemory();
  memory.bytes.fill(0xea);
  memory.bytes.set([0x4c, 0x00, 0x80], 0x8000);
  memory.bytes[0x9000] = 0x40;
  memory.bytes[0xfffa] = 0;
  memory.bytes[0xfffb] = 0x90;
  memory.bytes[0xfffc] = 0;
  memory.bytes[0xfffd] = 0x80;
  const cpu = new Cpu();
  cpu.setCpuBus(memory);
  cpu.reset();
  const ppu = new Ppu();
  ppu.setPpuBus(bus);
  ppu.setCpu(cpu);
  ppu.reset();
  bus.reset();
  for (let i = 0; i < 8192; i += 1) bus.setValue(i, (i * 29 + (i >> 4) * 7 + mode * 11) & 0xff);
  for (let i = 0; i < 4096; i += 1) bus.setValue(0x2000 + i, (i * 13 + (i >> 5) * 3) & 0xff);
  for (let i = 0; i < 32; i += 1) bus.setValue(0x3f00 + i, (i * 3) & 63);
  ppu.writeOamaddr(0);
  for (let i = 0; i < 64; i += 1) {
    ppu.writeOamdata(i < 12 ? 15 : (i * 23) % 240);
    ppu.writeOamdata((i * 7) & 0xff);
    ppu.writeOamdata((i * 37) & 0xff);
    ppu.writeOamdata((i * 13) & 0xff);
  }
  const ctrl = mode === 0 ? 0x98 : (mode === 1 ? 0x20 : 0x80);
  ppu.writeCtrl(ctrl);
  ppu.writeMask(mode === 2 ? 0x08 : 0x1e);
  ppu.writeScroll(3);
  ppu.writeScroll(5);
  let suppressed = false;
  let enabled = false;
  let reads = 2166136261;
  const noteRead = (value: number) => { reads = Math.imul(reads ^ value, 16777619) >>> 0; };
  const registers = cpu as unknown as CpuRegisters;
  for (let i = 0; i < 200000; i += 1) {
    if (i === 137) { ppu.writeScroll(0x33); ppu.writeScroll(0x9b); }
    if (i === 4012) { ppu.writeAddr(0x20); ppu.writeAddr(0x3f); ppu.writeData(0xb7); noteRead(ppu.getStatus()); }
    if (i === 24007) ppu.writeCtrl(ctrl ^ 0x30);
    if (i === 53000) ppu.writeMask(mode === 2 ? 0x0a : 0x1e);
    if (i === 89500) {
      bus.setValue(0x1012, 0xa5);
      ppu.writeOamaddr(0xf0);
      for (let j = 0; j < 20; j += 1) ppu.writeOamdata((j * 11) & 0xff);
    }
    if (i === 110000) {
      ppu.writeAddr(0x3f); ppu.writeAddr(0x05); noteRead(ppu.readData());
      ppu.writeAddr(0x20); ppu.writeAddr(0x01); noteRead(ppu.readData()); noteRead(ppu.readData());
    }
    if (i === 160000) {
      const page = new Uint8Array(256);
      for (let j = 0; j < page.length; j += 1) page[j] = (j * 19) & 0xff;
      ppu.oamDma(page);
      noteRead(ppu.getOamdata());
    }
    if (mode === 1 && !suppressed && ppu.scanline === 241 && ppu.cycle === 1) {
      noteRead(ppu.getStatus());
      suppressed = true;
    }
    if (mode === 2 && !enabled && ppu.scanline === 241 && ppu.cycle === 2) {
      ppu.writeCtrl(0);
      ppu.writeCtrl(0x80);
      enabled = true;
    }
    ppu.step();
    if ((i + 1) % 3 === 0) cpu.step();
    if ((i + 1) % 30000 !== 0 && i !== 199999) continue;
    let frameHash = 2166136261;
    for (const value of ppu.frameBytes) frameHash = Math.imul(frameHash ^ value, 16777619) >>> 0;
    const expected = [
      mode, i + 1, ppu.scanline, ppu.cycle, ppu.frameDx, ppu.frameFinished,
      ppu.regStatus.getData(), ppu.dataAddress.getData(), frameHash, reads,
      registers.regPc, registers.regSp, cpu.status, cpu.pendingCycles(), memory.hash,
    ].join(',');
    if (actual[line] !== expected) {
      throw new Error(`PPU mismatch: scenario ${mode}, dot ${i + 1}\nexpected: ${expected}\nactual:   ${actual[line]}`);
    }
    line += 1;
  }
}
if (line !== actual.length) throw new Error('Unexpected native PPU test output');
console.log(`PPU differential tests passed (${line} frame/timing checkpoints).`);

class RecordingCpu extends Cpu {
  nmis: number[] = [];
  override requestNmi(delayInstructions = 0): void { this.nmis.push(delayInstructions); }
}

const fastCpu = new RecordingCpu();
const slowCpu = new RecordingCpu();
const fastPpu = new Ppu();
const slowPpu = new Ppu();
fastPpu.setCpu(fastCpu);
slowPpu.setCpu(slowCpu);
for (let scanline = 240; scanline <= 260; scanline += 1) {
  for (let cycle = 0; cycle <= 340; cycle += 1) {
    for (const pendingNmi of [false, true]) {
      for (const [ppu, cpu] of [[fastPpu, fastCpu], [slowPpu, slowCpu]] as const) {
        ppu.reset();
        cpu.nmis = [];
        ppu.writeCtrl(0x80);
        if (pendingNmi) {
          ppu.scanline = 241;
          ppu.cycle = 1;
          ppu.step();
        }
        ppu.scanline = scanline;
        ppu.cycle = cycle;
        ppu.evenFrame = cycle % 2 === 0;
      }
      fastPpu.runDots(3);
      for (let dot = 0; dot < 3; dot += 1) slowPpu.step();
      const state = (ppu: Ppu, cpu: RecordingCpu) => [
        ppu.scanline, ppu.cycle, ppu.evenFrame, ppu.frameDx, ppu.frameFinished,
        ppu.regStatus.getData(), ppu.dataAddress.getData(), cpu.nmis,
      ];
      deepStrictEqual(state(fastPpu, fastCpu), state(slowPpu, slowCpu),
        `vblank runDots mismatch at ${scanline}:${cycle}, pending NMI=${pendingNmi}`);
      fastPpu.runDots(3);
      for (let dot = 0; dot < 3; dot += 1) slowPpu.step();
      deepStrictEqual(state(fastPpu, fastCpu), state(slowPpu, slowCpu),
        `vblank runDots follow-up mismatch at ${scanline}:${cycle}, pending NMI=${pendingNmi}`);
    }
  }
}
console.log('PPU vblank fast path matches individual dots at every boundary and with pending NMI.');
