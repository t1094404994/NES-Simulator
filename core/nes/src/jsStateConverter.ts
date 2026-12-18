import type { Cpu } from './cpu';
import type { Ppu } from './ppu';
import {
  CORE_JS,
  decodeMachineState,
  encodeMachineState,
  fnv1a,
  type MachineState,
} from './machineState';

export interface JsSnapshot {
  rom: Uint8Array;
  mapper: number;
  cpu: ReturnType<Cpu['exportExecution']>;
  ram: Uint8Array;
  ppu: ReturnType<Ppu['exportMachine']>;
  nametables: Uint8Array;
  palette: Uint8Array;
  buttons: [number, number];
  strobes: [boolean, boolean];
  apuRegs: Uint8Array;
  apuFrameIrq: boolean;
  apuClock: number;
  prgRam: Uint8Array;
  chrRam: Uint8Array;
  extraChr: Uint8Array;
  eeprom: Uint8Array;
  mapperRegs: Uint8Array;
}

function executionTail(cpu: JsSnapshot['cpu']): Uint8Array {
  const bytes = new Uint8Array(18);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, cpu.cyclesWait & 0xffff, true);
  view.setUint16(2, cpu.address & 0xffff, true);
  view.setUint16(4, cpu.addressRel & 0xffff, true);
  bytes[6] = cpu.opcode & 0xff;
  bytes[7] = cpu.nmiDelay & 0xff;
  bytes[8] = cpu.irqFlag & 0xff;
  bytes[9] = cpu.irqInProcess & 0xff;
  bytes[10] = cpu.halted ? 1 : 0;
  bytes[11] = cpu.operandHi & 0xff;
  bytes[12] = cpu.pageCrossed ? 1 : 0;
  view.setUint32(14, cpu.clockCount >>> 0, true);
  return bytes;
}

export function applyJsTail(cpu: JsSnapshot['cpu'], tail: Uint8Array): JsSnapshot['cpu'] {
  if (tail.length < 18) return cpu;
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  return {
    ...cpu,
    cyclesWait: view.getUint16(0, true),
    address: view.getUint16(2, true),
    addressRel: view.getUint16(4, true),
    opcode: tail[6],
    nmiDelay: tail[7],
    irqFlag: tail[8],
    irqInProcess: tail[9],
    halted: tail[10] !== 0,
    operandHi: tail[11],
    pageCrossed: tail[12] !== 0,
    clockCount: view.getUint32(14, true),
  };
}

/** 把 JS 核心的私有结构收成功能模型，再编码。 */
export function exportJsMachine(input: JsSnapshot): Uint8Array {
  const ppu = input.ppu;
  return encodeMachineState({
    version: 1,
    mapper: input.mapper & 0xff,
    romHash: fnv1a(input.rom),
    coreKind: CORE_JS,
    execution: executionTail(input.cpu),
    cpu: {
      pc: input.cpu.pc,
      a: input.cpu.a,
      x: input.cpu.x,
      y: input.cpu.y,
      sp: input.cpu.sp,
      status: input.cpu.status,
      nmiPending: input.cpu.nmiPending,
      cycleFrame: input.cpu.cycleFrame,
      irqCounter: input.cpu.irqCounter,
    },
    ram: input.ram,
    ppu: {
      ctrl: ppu.ctrl,
      mask: ppu.mask,
      status: ppu.status,
      oamAddress: ppu.oamAddress,
      latch: ppu.latch,
      fineX: ppu.fineX,
      dataBuffer: ppu.dataBuffer,
      evenFrame: ppu.evenFrame,
      scanline: ppu.scanline,
      dot: ppu.dot,
      frameFinished: ppu.frameFinished,
      nmiDelayDots: ppu.nmiDelayDots,
      suppressVblank: ppu.suppressVblank,
      v: ppu.v,
      t: ppu.t,
    },
    oam: ppu.oam,
    palette: input.palette,
    nametables: input.nametables,
    buttons: input.buttons,
    strobes: input.strobes,
    apuRegs: input.apuRegs,
    apuFrameIrq: input.apuFrameIrq,
    apuClock: input.apuClock,
    prgRam: input.prgRam,
    chrRam: input.chrRam,
    extraChr: input.extraChr,
    eeprom: input.eeprom,
    mapperRegs: input.mapperRegs,
  });
}

/** 解码功能模型。ROM 摘要不符时拒绝，避免把别的游戏写进当前核心。 */
export function importJsMachine(bytes: Uint8Array, rom: Uint8Array): MachineState {
  const state = decodeMachineState(bytes);
  if (state.romHash !== fnv1a(rom)) throw new Error('machine state does not match this ROM');
  return state;
}
