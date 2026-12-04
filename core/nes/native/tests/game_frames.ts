import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Apu } from '../../src/apu';
import { CartridgeReader } from '../../src/cartridge';
import { Controller } from '../../src/controller';
import { Cpu } from '../../src/cpu';
import { CpuBus } from '../../src/cpuBus';
import { Ppu } from '../../src/ppu';
import { PpuBus } from '../../src/ppuBus';

class HeadlessApu extends Apu {
  override read4015(): number { return 0; }
  override setData(_index: number, _value: number): void {}
}
class TraceBus extends CpuBus {
  hash = 2166136261;
  dmaCount = 0;
  override setValue(address: number, value: number): void {
    this.hash = Math.imul(this.hash ^ ((address << 8) | value), 16777619) >>> 0;
    if (address === 0x4014) this.dmaCount += 1;
    super.setValue(address, value);
  }
}
type CpuRegisters = { regPc: number; regA: number; regX: number; regY: number; regSp: number };

const binary = process.argv[2];
if (!binary) throw new Error('Expected the native game frame test executable path');
const roms = ['../../source/SuperMarioBros.nes', '../../source/Soccer (JU).nes'];
const actual = execFileSync(binary, roms, { encoding: 'utf8' }).trim().split('\n');
let line = 0;
for (let index = 0; index < roms.length; index += 1) {
  const cart = new CartridgeReader();
  if (!cart.resetData(Uint8Array.from(readFileSync(roms[index])).buffer)) throw new Error(`Invalid ROM: ${roms[index]}`);
  const cpu = new Cpu();
  const bus = new TraceBus();
  const ppu = new Ppu();
  const ppuBus = new PpuBus();
  const player1 = new Controller();
  const player2 = new Controller();
  player1.reset(true); player2.reset(false);
  ppuBus.setCartridgeReader(cart);
  ppu.setCpu(cpu); ppu.setPpuBus(ppuBus);
  bus.setCpu(cpu); bus.setPpu(ppu); bus.setApu(new HeadlessApu());
  bus.setControllerL(player1); bus.setControllerR(player2); bus.setCartridgeReader(cart);
  cpu.setCpuBus(bus);
  cpu.reset(); ppu.reset(); ppuBus.reset();
  const registers = cpu as unknown as CpuRegisters;
  for (let frame = 0; frame < 20; frame += 1) {
    const previous = ppu.frameFinished;
    while (ppu.frameFinished === previous) {
      ppu.step(); ppu.step(); ppu.step();
      cpu.step();
    }
    let frameHash = 2166136261;
    for (const value of ppu.frameBytes) frameHash = Math.imul(frameHash ^ value, 16777619) >>> 0;
    const expected = [
      index, frame, registers.regPc, registers.regA, registers.regX, registers.regY,
      registers.regSp, cpu.status, cpu.pendingCycles(), ppu.scanline, ppu.cycle,
      frameHash, bus.hash, bus.dmaCount,
    ].join(',');
    if (actual[line] !== expected) {
      throw new Error(`Game frame mismatch: ${roms[index]}, frame ${frame}\nexpected: ${expected}\nactual:   ${actual[line]}`);
    }
    line += 1;
  }
  if (bus.dmaCount === 0) throw new Error(`Game frame test did not exercise DMA: ${roms[index]}`);
}
if (line !== actual.length) throw new Error('Unexpected game frame test output');
console.log(`Game frame differential passed (${roms.length} ROMs, 20 frames each; APU stubbed).`);
