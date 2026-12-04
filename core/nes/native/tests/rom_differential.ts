import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Apu } from '../../src/apu';
import { CartridgeReader } from '../../src/cartridge';
import { Controller } from '../../src/controller';
import { Cpu } from '../../src/cpu';
import { CpuBus } from '../../src/cpuBus';
import { Ppu } from '../../src/ppu';
import { PpuBus } from '../../src/ppuBus';

class HeadlessPpu extends Ppu {
  private testStatus = 0x80;
  override getStatus(): number { this.testStatus ^= 0x80; return this.testStatus; }
  override getOamdata(): number { return 0; }
  override readData(): number { return 0; }
  override writeCtrl(_value: number): void {}
  override writeMask(_value: number): void {}
  override writeOamaddr(_value: number): void {}
  override writeOamdata(_value: number): void {}
  override writeScroll(_value: number): void {}
  override writeAddr(_value: number): void {}
  override writeData(_value: number): void {}
  override oamDma(_page: Uint8Array): void {}
}

class HeadlessApu extends Apu {
  override read4015(): number { return 0; }
  override setData(_index: number, _value: number): void {}
}

class TracingBus extends CpuBus {
  hash = 2166136261;
  override setValue(address: number, value: number): void {
    this.hash = Math.imul(this.hash ^ ((address << 8) | value), 16777619) >>> 0;
    super.setValue(address, value);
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

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native ROM test executable path');
const roms = ['../../source/SuperMarioBros.nes', '../../source/Soccer (JU).nes'];
const actual = execFileSync(binary, roms, { encoding: 'utf8' }).trim().split('\n');
let line = 0;
for (let index = 0; index < roms.length; index += 1) {
  const cart = new CartridgeReader();
  if (!cart.resetData(Uint8Array.from(readFileSync(roms[index])).buffer)) {
    throw new Error(`Invalid test ROM: ${roms[index]}`);
  }
  const cpu = new Cpu();
  const bus = new TracingBus();
  const ppu = new HeadlessPpu();
  const player1 = new Controller();
  const player2 = new Controller();
  player1.reset(true);
  player2.reset(false);
  ppu.setPpuBus(new PpuBus());
  bus.setCpu(cpu);
  bus.setPpu(ppu);
  bus.setApu(new HeadlessApu());
  bus.setControllerL(player1);
  bus.setControllerR(player2);
  bus.setCartridgeReader(cart);
  cpu.setCpuBus(bus);
  cpu.reset();
  const registers = cpu as unknown as CpuRegisters;
  for (let tick = 1; tick <= 200000; tick += 1) {
    cpu.step();
    if (tick % 5000 !== 0) continue;
    const expected = [
      index, tick, registers.regPc, registers.regA, registers.regX, registers.regY,
      registers.regSp, cpu.status, cpu.pendingCycles(), registers.halted ? 1 : 0, bus.hash,
    ].join(',');
    if (actual[line] !== expected) {
      throw new Error(`Headless ROM mismatch: ${roms[index]}, tick ${tick}\nexpected: ${expected}\nactual:   ${actual[line]}`);
    }
    line += 1;
  }
}
if (line !== actual.length) throw new Error('Unexpected native ROM test output');
console.log(`Headless ROM CPU/bus differential passed (${roms.length} ROMs, 200000 cycles each).`);
