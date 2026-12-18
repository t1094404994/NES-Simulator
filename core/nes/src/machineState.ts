/** 与具体核心无关的主机事实。JS 和原生各自用转换器读写自己的结构。 */

export const MACHINE_MAGIC = 'NST1';
export const MACHINE_VERSION = 1;
export const CORE_JS = 1;
export const CORE_NATIVE = 2;

export interface CpuStateModel {
  pc: number;
  a: number;
  x: number;
  y: number;
  sp: number;
  status: number;
  nmiPending: boolean;
  cycleFrame: number;
  irqCounter: number;
}

export interface PpuStateModel {
  ctrl: number;
  mask: number;
  status: number;
  oamAddress: number;
  latch: boolean;
  fineX: number;
  dataBuffer: number;
  evenFrame: boolean;
  scanline: number;
  dot: number;
  frameFinished: number;
  nmiDelayDots: number;
  suppressVblank: boolean;
  v: number;
  t: number;
}

export interface MachineState {
  version: number;
  mapper: number;
  romHash: number;
  coreKind: number;
  execution: Uint8Array;
  cpu: CpuStateModel;
  ram: Uint8Array;
  ppu: PpuStateModel;
  oam: Uint8Array;
  palette: Uint8Array;
  nametables: Uint8Array;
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

export function fnv1a(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

class Writer {
  private readonly parts: number[] = [];

  u8(value: number): void {
    this.parts.push(value & 0xff);
  }

  u16(value: number): void {
    this.u8(value);
    this.u8(value >> 8);
  }

  u32(value: number): void {
    this.u16(value);
    this.u16(value >>> 16);
  }

  i16(value: number): void {
    this.u16(value);
  }

  i32(value: number): void {
    this.u32(value);
  }

  raw(value: Uint8Array): void {
    for (let i = 0; i < value.length; i += 1) this.parts.push(value[i]);
  }

  block(value: Uint8Array): void {
    if (value.length > 0xffff) throw new Error('state block is too large');
    this.u16(value.length);
    this.raw(value);
  }

  finish(): Uint8Array {
    return Uint8Array.from(this.parts);
  }
}

class Reader {
  private offset = 0;

  constructor(private readonly bytes: Uint8Array) {}

  private need(count: number): void {
    if (this.offset + count > this.bytes.length) throw new Error('truncated machine state');
  }

  u8(): number {
    this.need(1);
    return this.bytes[this.offset++];
  }

  u16(): number {
    return this.u8() | (this.u8() << 8);
  }

  u32(): number {
    return (this.u16() | (this.u16() << 16)) >>> 0;
  }

  i16(): number {
    const value = this.u16();
    return value & 0x8000 ? value - 0x10000 : value;
  }

  i32(): number {
    return this.u32() | 0;
  }

  take(count: number): Uint8Array {
    this.need(count);
    const slice = this.bytes.slice(this.offset, this.offset + count);
    this.offset += count;
    return slice;
  }

  block(): Uint8Array {
    return this.take(this.u16());
  }

  done(): void {
    if (this.offset !== this.bytes.length) throw new Error('trailing machine state');
  }
}

export function encodeMachineState(state: MachineState): Uint8Array {
  const writer = new Writer();
  for (const char of MACHINE_MAGIC) writer.u8(char.charCodeAt(0));
  writer.u16(MACHINE_VERSION);
  writer.u8(state.mapper);
  writer.u8(state.coreKind);
  writer.u32(state.romHash);
  if (state.execution.length > 255) throw new Error('execution tail is too large');
  writer.u8(state.execution.length);
  writer.raw(state.execution);
  writer.u16(state.cpu.pc);
  writer.u8(state.cpu.a);
  writer.u8(state.cpu.x);
  writer.u8(state.cpu.y);
  writer.u8(state.cpu.sp);
  writer.u8(state.cpu.status);
  writer.u8(state.cpu.nmiPending ? 1 : 0);
  writer.u32(state.cpu.cycleFrame);
  writer.u16(state.cpu.irqCounter);
  if (state.ram.length !== 2048) throw new Error('CPU RAM must be 2048 bytes');
  writer.raw(state.ram);
  const ppu = state.ppu;
  writer.u8(ppu.ctrl);
  writer.u8(ppu.mask);
  writer.u8(ppu.status);
  writer.u8(ppu.oamAddress);
  writer.u8(ppu.latch ? 1 : 0);
  writer.u8(ppu.fineX);
  writer.u8(ppu.dataBuffer);
  writer.u8(ppu.evenFrame ? 1 : 0);
  writer.i16(ppu.scanline);
  writer.u16(ppu.dot);
  writer.i32(ppu.frameFinished);
  writer.i16(ppu.nmiDelayDots);
  writer.u8(ppu.suppressVblank ? 1 : 0);
  writer.u16(ppu.v);
  writer.u16(ppu.t);
  if (state.oam.length !== 256 || state.palette.length !== 32 || state.nametables.length !== 4096) {
    throw new Error('PPU memory has the wrong size');
  }
  if (state.apuRegs.length !== 24) throw new Error('APU registers must be 24 bytes');
  writer.raw(state.oam);
  writer.raw(state.palette);
  writer.raw(state.nametables);
  writer.u8(state.buttons[0]);
  writer.u8(state.buttons[1]);
  writer.u8(state.strobes[0] ? 1 : 0);
  writer.u8(state.strobes[1] ? 1 : 0);
  writer.raw(state.apuRegs);
  writer.u8(state.apuFrameIrq ? 1 : 0);
  writer.u16(state.apuClock);
  writer.block(state.prgRam);
  writer.block(state.chrRam);
  writer.block(state.extraChr);
  writer.block(state.eeprom);
  writer.block(state.mapperRegs);
  return writer.finish();
}

export function decodeMachineState(bytes: Uint8Array): MachineState {
  const reader = new Reader(bytes);
  const magic = String.fromCharCode(reader.u8(), reader.u8(), reader.u8(), reader.u8());
  if (magic !== MACHINE_MAGIC) throw new Error('unrecognized machine state');
  const version = reader.u16();
  if (version !== MACHINE_VERSION) throw new Error('unsupported machine state');
  const mapper = reader.u8();
  const coreKind = reader.u8();
  const romHash = reader.u32();
  const execution = reader.take(reader.u8());
  const cpu: CpuStateModel = {
    pc: reader.u16(),
    a: reader.u8(),
    x: reader.u8(),
    y: reader.u8(),
    sp: reader.u8(),
    status: reader.u8(),
    nmiPending: reader.u8() !== 0,
    cycleFrame: reader.u32(),
    irqCounter: reader.u16(),
  };
  const ram = reader.take(2048);
  const ppu: PpuStateModel = {
    ctrl: reader.u8(),
    mask: reader.u8(),
    status: reader.u8(),
    oamAddress: reader.u8(),
    latch: reader.u8() !== 0,
    fineX: reader.u8(),
    dataBuffer: reader.u8(),
    evenFrame: reader.u8() !== 0,
    scanline: reader.i16(),
    dot: reader.u16(),
    frameFinished: reader.i32(),
    nmiDelayDots: reader.i16(),
    suppressVblank: reader.u8() !== 0,
    v: reader.u16(),
    t: reader.u16(),
  };
  const oam = reader.take(256);
  const palette = reader.take(32);
  const nametables = reader.take(4096);
  const buttons: [number, number] = [reader.u8(), reader.u8()];
  const strobes: [boolean, boolean] = [reader.u8() !== 0, reader.u8() !== 0];
  const apuRegs = reader.take(24);
  const apuFrameIrq = reader.u8() !== 0;
  const apuClock = reader.u16();
  const state: MachineState = {
    version,
    mapper,
    romHash,
    coreKind,
    execution,
    cpu,
    ram,
    ppu,
    oam,
    palette,
    nametables,
    buttons,
    strobes,
    apuRegs,
    apuFrameIrq,
    apuClock,
    prgRam: reader.block(),
    chrRam: reader.block(),
    extraChr: reader.block(),
    eeprom: reader.block(),
    mapperRegs: reader.block(),
  };
  reader.done();
  return state;
}
