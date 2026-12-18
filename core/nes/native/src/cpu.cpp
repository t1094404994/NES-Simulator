#include "cpu.h"

#include <algorithm>
#include <array>

namespace nes {
namespace {

enum class Mode { IMP, IMM, ABS, ZP0, ABX, ABY, ZPX, ZPY, IND, IZX, IZY, REL };
enum class Op {
  ADC, AND, ASL, BCC, BCS, BEQ, BIT, BMI, BNE, BPL, BRK, BVC, BVS,
  CLC, CLD, CLI, CLV, CMP, CPX, CPY, DEC, DEX, DEY, EOR, INC, INX,
  INY, JMP, JSR, LDA, LDX, LDY, LSR, NOP, ORA, PHA, PHP, PLA, PLP,
  ROL, ROR, RTI, RTS, SBC, SEC, SED, SEI, STA, STX, STY, TAX, TAY,
  TSX, TXA, TXS, TYA, SLO, RLA, SRE, RRA, SAX, LAX, DCP, ISC, AAC,
  ASR, ARR, ATX, AXS, ANE, AHX, SHY, SHX, TAS, LAS, KIL
};
struct Instruction { Op op; Mode mode; unsigned cycles; };
#define T(op, mode, cycles) Instruction{Op::op, Mode::mode, cycles}
constexpr std::array<Instruction, 256> instructions{{
T(BRK,IMM,7), T(ORA,IZX,6), T(KIL,IMP,2), T(SLO,IZX,8), T(NOP,ZP0,3), T(ORA,ZP0,3), T(ASL,ZP0,5), T(SLO,ZP0,5), T(PHP,IMP,3), T(ORA,IMM,2), T(ASL,IMP,2), T(AAC,IMM,2), T(NOP,ABS,4), T(ORA,ABS,4), T(ASL,ABS,6), T(SLO,ABS,6),
T(BPL,REL,2), T(ORA,IZY,5), T(KIL,IMP,2), T(SLO,IZY,8), T(NOP,ZPX,4), T(ORA,ZPX,4), T(ASL,ZPX,6), T(SLO,ZPX,6), T(CLC,IMP,2), T(ORA,ABY,4), T(NOP,IMP,2), T(SLO,ABY,7), T(NOP,ABX,4), T(ORA,ABX,4), T(ASL,ABX,7), T(SLO,ABX,7),
T(JSR,ABS,6), T(AND,IZX,6), T(KIL,IMP,2), T(RLA,IZX,8), T(BIT,ZP0,3), T(AND,ZP0,3), T(ROL,ZP0,5), T(RLA,ZP0,5), T(PLP,IMP,4), T(AND,IMM,2), T(ROL,IMP,2), T(AAC,IMM,2), T(BIT,ABS,4), T(AND,ABS,4), T(ROL,ABS,6), T(RLA,ABS,6),
T(BMI,REL,2), T(AND,IZY,5), T(KIL,IMP,2), T(RLA,IZY,8), T(NOP,ZPX,4), T(AND,ZPX,4), T(ROL,ZPX,6), T(RLA,ZPX,6), T(SEC,IMP,2), T(AND,ABY,4), T(NOP,IMP,2), T(RLA,ABY,7), T(NOP,ABX,4), T(AND,ABX,4), T(ROL,ABX,7), T(RLA,ABX,7),
T(RTI,IMP,6), T(EOR,IZX,6), T(KIL,IMP,2), T(SRE,IZX,8), T(NOP,ZP0,3), T(EOR,ZP0,3), T(LSR,ZP0,5), T(SRE,ZP0,5), T(PHA,IMP,3), T(EOR,IMM,2), T(LSR,IMP,2), T(ASR,IMM,2), T(JMP,ABS,3), T(EOR,ABS,4), T(LSR,ABS,6), T(SRE,ABS,6),
T(BVC,REL,2), T(EOR,IZY,5), T(KIL,IMP,2), T(SRE,IZY,8), T(NOP,ZPX,4), T(EOR,ZPX,4), T(LSR,ZPX,6), T(SRE,ZPX,6), T(CLI,IMP,2), T(EOR,ABY,4), T(NOP,IMP,2), T(SRE,ABY,7), T(NOP,ABX,4), T(EOR,ABX,4), T(LSR,ABX,7), T(SRE,ABX,7),
T(RTS,IMP,6), T(ADC,IZX,6), T(KIL,IMP,2), T(RRA,IZX,8), T(NOP,ZP0,3), T(ADC,ZP0,3), T(ROR,ZP0,5), T(RRA,ZP0,5), T(PLA,IMP,4), T(ADC,IMM,2), T(ROR,IMP,2), T(ARR,IMM,2), T(JMP,IND,5), T(ADC,ABS,4), T(ROR,ABS,6), T(RRA,ABS,6),
T(BVS,REL,2), T(ADC,IZY,5), T(KIL,IMP,2), T(RRA,IZY,8), T(NOP,ZPX,4), T(ADC,ZPX,4), T(ROR,ZPX,6), T(RRA,ZPX,6), T(SEI,IMP,2), T(ADC,ABY,4), T(NOP,IMP,2), T(RRA,ABY,7), T(NOP,ABX,4), T(ADC,ABX,4), T(ROR,ABX,7), T(RRA,ABX,7),
T(NOP,IMM,2), T(STA,IZX,6), T(NOP,IMM,2), T(SAX,IZX,6), T(STY,ZP0,3), T(STA,ZP0,3), T(STX,ZP0,3), T(SAX,ZP0,3), T(DEY,IMP,2), T(NOP,IMM,2), T(TXA,IMP,2), T(ANE,IMM,2), T(STY,ABS,4), T(STA,ABS,4), T(STX,ABS,4), T(SAX,ABS,4),
T(BCC,REL,2), T(STA,IZY,6), T(KIL,IMP,2), T(AHX,IZY,6), T(STY,ZPX,4), T(STA,ZPX,4), T(STX,ZPY,4), T(SAX,ZPY,4), T(TYA,IMP,2), T(STA,ABY,5), T(TXS,IMP,2), T(TAS,ABY,5), T(SHY,ABX,5), T(STA,ABX,5), T(SHX,ABY,5), T(AHX,ABY,5),
T(LDY,IMM,2), T(LDA,IZX,6), T(LDX,IMM,2), T(LAX,IZX,6), T(LDY,ZP0,3), T(LDA,ZP0,3), T(LDX,ZP0,3), T(LAX,ZP0,3), T(TAY,IMP,2), T(LDA,IMM,2), T(TAX,IMP,2), T(ATX,IMM,2), T(LDY,ABS,4), T(LDA,ABS,4), T(LDX,ABS,4), T(LAX,ABS,4),
T(BCS,REL,2), T(LDA,IZY,5), T(KIL,IMP,2), T(LAX,IZY,5), T(LDY,ZPX,4), T(LDA,ZPX,4), T(LDX,ZPY,4), T(LAX,ZPY,4), T(CLV,IMP,2), T(LDA,ABY,4), T(TSX,IMP,2), T(LAS,ABY,4), T(LDY,ABX,4), T(LDA,ABX,4), T(LDX,ABY,4), T(LAX,ABY,4),
T(CPY,IMM,2), T(CMP,IZX,6), T(NOP,IMM,2), T(DCP,IZX,8), T(CPY,ZP0,3), T(CMP,ZP0,3), T(DEC,ZP0,5), T(DCP,ZP0,5), T(INY,IMP,2), T(CMP,IMM,2), T(DEX,IMP,2), T(AXS,IMM,2), T(CPY,ABS,4), T(CMP,ABS,4), T(DEC,ABS,6), T(DCP,ABS,6),
T(BNE,REL,2), T(CMP,IZY,5), T(KIL,IMP,2), T(DCP,IZY,8), T(NOP,ZPX,4), T(CMP,ZPX,4), T(DEC,ZPX,6), T(DCP,ZPX,6), T(CLD,IMP,2), T(CMP,ABY,4), T(NOP,IMP,2), T(DCP,ABY,7), T(NOP,ABX,4), T(CMP,ABX,4), T(DEC,ABX,7), T(DCP,ABX,7),
T(CPX,IMM,2), T(SBC,IZX,6), T(NOP,IMM,2), T(ISC,IZX,8), T(CPX,ZP0,3), T(SBC,ZP0,3), T(INC,ZP0,5), T(ISC,ZP0,5), T(INX,IMP,2), T(SBC,IMM,2), T(NOP,IMP,2), T(SBC,IMM,2), T(CPX,ABS,4), T(SBC,ABS,4), T(INC,ABS,6), T(ISC,ABS,6),
T(BEQ,REL,2), T(SBC,IZY,5), T(KIL,IMP,2), T(ISC,IZY,8), T(NOP,ZPX,4), T(SBC,ZPX,4), T(INC,ZPX,6), T(ISC,ZPX,6), T(SED,IMP,2), T(SBC,ABY,4), T(NOP,IMP,2), T(ISC,ABY,7), T(NOP,ABX,4), T(SBC,ABX,4), T(INC,ABX,7), T(ISC,ABX,7),
}};
#undef T
constexpr std::uint8_t C = 0x01, Z = 0x02, I = 0x04, D = 0x08;
constexpr std::uint8_t B = 0x10, U = 0x20, V = 0x40, N = 0x80;

} // namespace

std::uint8_t Cpu::fetch() { return bus_.read(state_.pc++); }
std::uint16_t Cpu::fetchWord() {
  const auto lo = fetch();
  return static_cast<std::uint16_t>(lo | (fetch() << 8));
}
void Cpu::push(std::uint8_t value) { bus_.write(0x100 | state_.sp--, value); }
std::uint8_t Cpu::pop() { return bus_.read(0x100 | ++state_.sp); }
void Cpu::setFlag(std::uint8_t mask, bool value) {
  if (value) state_.status |= mask;
  else state_.status &= static_cast<std::uint8_t>(~mask);
}
bool Cpu::flag(std::uint8_t mask) const { return (state_.status & mask) != 0; }
void Cpu::setZN(std::uint8_t value) {
  setFlag(Z, value == 0);
  setFlag(N, (value & 0x80) != 0);
}

void Cpu::reset() {
  state_ = CpuState{};
  const auto lo = bus_.read(0xfffc);
  state_.pc = static_cast<std::uint16_t>(lo | (bus_.read(0xfffd) << 8));
  cycles_ = 0;
  nmiDelay_ = 0;
  irqCounter_ = 0;
  clockCount_ = 0;
  cycleFrame_ = 0;
  nmiPending_ = irqPending_ = halted_ = false;
}

void Cpu::importArch(CpuState state, bool nmiPending, unsigned irqLine, int cycleFrame) {
  state_ = state;
  nmiPending_ = nmiPending;
  irqCounter_ = irqLine;
  cycleFrame_ = cycleFrame;
  cycles_ = 0;
  halted_ = false;
}

void Cpu::requestNmi(unsigned delayInstructions) {
  nmiPending_ = true;
  nmiDelay_ = std::max(nmiDelay_, delayInstructions);
}
void Cpu::requestIrq() {
  irqPending_ = true;
  if (!flag(I)) irqCounter_ = 1;
}
void Cpu::clearIrq() {
  irqPending_ = false;
  irqCounter_ = 0;
}
void Cpu::interrupt(std::uint16_t vector) {
  push(static_cast<std::uint8_t>(state_.pc >> 8));
  push(static_cast<std::uint8_t>(state_.pc));
  push(static_cast<std::uint8_t>((state_.status | U) & ~B));
  setFlag(I, true);
  const auto lo = bus_.read(vector);
  state_.pc = static_cast<std::uint16_t>(lo | (bus_.read(vector + 1) << 8));
  cycles_ = 7;
  cycleFrame_ += 7;
}

void Cpu::dmaSleep() {
  const int delay = (clockCount_ & 1) ? 514 : 513;
  cycles_ += delay;
  cycleFrame_ += delay;
}

void Cpu::tick() {
  tickInternal();
  ++clockCount_;
}

void Cpu::tickInternal() {
  if (halted_) return;
  if (cycles_ != 0) { --cycles_; return; }
  if (nmiPending_ && nmiDelay_ == 0) {
    nmiPending_ = false;
    interrupt(0xfffa);
    --cycles_;
    return;
  }
  if (nmiPending_ && nmiDelay_ > 0) --nmiDelay_;
  if (irqCounter_ != 0 && --irqCounter_ == 0) {
    if (!flag(I)) {
      irqPending_ = false;
      interrupt(0xfffe);
      --cycles_;
      return;
    }
    irqPending_ = true;
  }

  const auto opcode = fetch();
  const auto instruction = instructions[opcode];
  state_.status |= U;
  std::uint16_t address = 0;
  std::uint8_t baseHigh = 0;
  bool crossed = false;
  switch (instruction.mode) {
  case Mode::IMP: break;
  case Mode::IMM: address = state_.pc++; break;
  case Mode::ABS: address = fetchWord(); break;
  case Mode::ZP0: address = fetch(); break;
  case Mode::ZPX: address = static_cast<std::uint8_t>(fetch() + state_.x); break;
  case Mode::ZPY: address = static_cast<std::uint8_t>(fetch() + state_.y); break;
  case Mode::ABX:
  case Mode::ABY: {
    const auto base = fetchWord();
    baseHigh = static_cast<std::uint8_t>(base >> 8);
    address = static_cast<std::uint16_t>(base + (instruction.mode == Mode::ABX ? state_.x : state_.y));
    crossed = (base & 0xff00) != (address & 0xff00);
    break;
  }
  case Mode::IND: {
    const auto pointer = fetchWord();
    const auto lo = bus_.read(pointer);
    const auto hiAddress = static_cast<std::uint16_t>((pointer & 0xff00) | ((pointer + 1) & 0xff));
    address = static_cast<std::uint16_t>(lo | (bus_.read(hiAddress) << 8));
    break;
  }
  case Mode::IZX: {
    const auto pointer = static_cast<std::uint8_t>(fetch() + state_.x);
    const auto lo = bus_.read(pointer);
    address = static_cast<std::uint16_t>(lo | (bus_.read(static_cast<std::uint8_t>(pointer + 1)) << 8));
    break;
  }
  case Mode::IZY: {
    const auto pointer = fetch();
    const auto lo = bus_.read(pointer);
    const auto hi = bus_.read(static_cast<std::uint8_t>(pointer + 1));
    const auto base = static_cast<std::uint16_t>(lo | (hi << 8));
    baseHigh = hi;
    address = static_cast<std::uint16_t>(base + state_.y);
    crossed = (base & 0xff00) != (address & 0xff00);
    break;
  }
  case Mode::REL: address = fetch(); break;
  }

  unsigned extra = 0;
  const auto read = [&]() { return bus_.read(address); };
  const auto compare = [&](std::uint8_t value, std::uint8_t operand) {
    setFlag(C, value >= operand);
    setZN(static_cast<std::uint8_t>(value - operand));
  };
  const auto adc = [&](std::uint8_t operand) {
    const auto sum = static_cast<unsigned>(state_.a) + operand + (flag(C) ? 1u : 0u);
    setFlag(C, sum > 0xff);
    setFlag(V, ((state_.a ^ sum) & (operand ^ sum) & 0x80) != 0);
    state_.a = static_cast<std::uint8_t>(sum);
    setZN(state_.a);
  };
  const auto sbc = [&](std::uint8_t operand) {
    adc(static_cast<std::uint8_t>(operand ^ 0xff));
  };
  const auto branch = [&](bool take) {
    if (!take) return;
    const auto before = state_.pc;
    const int offset = address < 0x80 ? address : static_cast<int>(address) - 256;
    state_.pc = static_cast<std::uint16_t>(static_cast<int>(state_.pc) + offset);
    extra += 1 + ((before & 0xff00) != (state_.pc & 0xff00) ? 1 : 0);
  };
  const auto unstableStore = [&](std::uint8_t value) {
    auto high = static_cast<std::uint8_t>(address >> 8);
    if (crossed) high &= value;
    const auto target = static_cast<std::uint16_t>((high << 8) | (address & 0xff));
    bus_.write(target, static_cast<std::uint8_t>(value & static_cast<std::uint8_t>(baseHigh + 1)));
  };
  const auto shift = [&](Op op, std::uint8_t value) {
    std::uint8_t result = 0;
    if (op == Op::ASL || op == Op::SLO) {
      setFlag(C, (value & 0x80) != 0);
      result = static_cast<std::uint8_t>(value << 1);
    } else if (op == Op::LSR || op == Op::SRE) {
      setFlag(C, (value & 1) != 0);
      result = static_cast<std::uint8_t>(value >> 1);
    } else if (op == Op::ROL || op == Op::RLA) {
      result = static_cast<std::uint8_t>((value << 1) | (flag(C) ? 1 : 0));
      setFlag(C, (value & 0x80) != 0);
    } else {
      result = static_cast<std::uint8_t>((value >> 1) | (flag(C) ? 0x80 : 0));
      setFlag(C, (value & 1) != 0);
    }
    return result;
  };

  switch (instruction.op) {
  case Op::ADC: adc(read()); extra += crossed; break;
  case Op::SBC: sbc(read()); extra += crossed; break;
  case Op::AND: state_.a &= read(); setZN(state_.a); extra += crossed; break;
  case Op::ORA: state_.a |= read(); setZN(state_.a); extra += crossed; break;
  case Op::EOR: state_.a ^= read(); setZN(state_.a); extra += crossed; break;
  case Op::CMP: compare(state_.a, read()); extra += crossed; break;
  case Op::CPX: compare(state_.x, read()); break;
  case Op::CPY: compare(state_.y, read()); break;
  case Op::BIT: {
    const auto value = read();
    setFlag(Z, (state_.a & value) == 0); setFlag(V, (value & V) != 0); setFlag(N, (value & N) != 0);
    break;
  }
  case Op::LDA: state_.a = read(); setZN(state_.a); extra += crossed; break;
  case Op::LDX: state_.x = read(); setZN(state_.x); extra += crossed; break;
  case Op::LDY: state_.y = read(); setZN(state_.y); extra += crossed; break;
  case Op::LAX: state_.a = state_.x = read(); setZN(state_.a); extra += crossed; break;
  case Op::LAS: state_.a = state_.x = state_.sp = static_cast<std::uint8_t>(read() & state_.sp); setZN(state_.a); extra += crossed; break;
  case Op::STA: bus_.write(address, state_.a); break;
  case Op::STX: bus_.write(address, state_.x); break;
  case Op::STY: bus_.write(address, state_.y); break;
  case Op::SAX: bus_.write(address, state_.a & state_.x); break;
  case Op::ASL: case Op::LSR: case Op::ROL: case Op::ROR: {
    const bool accumulator = instruction.mode == Mode::IMP;
    const auto result = shift(instruction.op, accumulator ? state_.a : read());
    if (accumulator) state_.a = result; else bus_.write(address, result);
    setZN(result); break;
  }
  case Op::SLO: case Op::SRE: case Op::RLA: case Op::RRA: {
    const auto result = shift(instruction.op, read());
    bus_.write(address, result);
    if (instruction.op == Op::SLO) { state_.a |= result; setZN(state_.a); }
    if (instruction.op == Op::SRE) { state_.a ^= result; setZN(state_.a); }
    if (instruction.op == Op::RLA) { state_.a &= result; setZN(state_.a); }
    if (instruction.op == Op::RRA) adc(read());
    break;
  }
  case Op::INC: case Op::DEC: case Op::ISC: case Op::DCP: {
    const auto result = static_cast<std::uint8_t>(read() + ((instruction.op == Op::INC || instruction.op == Op::ISC) ? 1 : -1));
    bus_.write(address, result);
    if (instruction.op == Op::ISC) sbc(read());
    else if (instruction.op == Op::DCP) compare(state_.a, result);
    else setZN(result);
    break;
  }
  case Op::BCC: branch(!flag(C)); break;
  case Op::BCS: branch(flag(C)); break;
  case Op::BEQ: branch(flag(Z)); break;
  case Op::BNE: branch(!flag(Z)); break;
  case Op::BMI: branch(flag(N)); break;
  case Op::BPL: branch(!flag(N)); break;
  case Op::BVC: branch(!flag(V)); break;
  case Op::BVS: branch(flag(V)); break;
  case Op::JMP: state_.pc = address; break;
  case Op::JSR: --state_.pc; push(static_cast<std::uint8_t>(state_.pc >> 8)); push(static_cast<std::uint8_t>(state_.pc)); state_.pc = address; break;
  case Op::RTS: { const auto lo = pop(); state_.pc = static_cast<std::uint16_t>((lo | (pop() << 8)) + 1); break; }
  case Op::RTI: { state_.status = static_cast<std::uint8_t>((pop() & ~B) | U); const auto lo = pop(); state_.pc = static_cast<std::uint16_t>(lo | (pop() << 8)); if (irqPending_ && !flag(I)) irqCounter_ = 1; break; }
  case Op::BRK: push(static_cast<std::uint8_t>(state_.pc >> 8)); push(static_cast<std::uint8_t>(state_.pc)); push(state_.status | B | U); setFlag(I, true); { const auto lo = bus_.read(0xfffe); state_.pc = static_cast<std::uint16_t>(lo | (bus_.read(0xffff) << 8)); } break;
  case Op::PHA: push(state_.a); break;
  case Op::PHP: push(state_.status | B | U); setFlag(B, false); break;
  case Op::PLA: state_.a = pop(); setZN(state_.a); break;
  case Op::PLP: state_.status = static_cast<std::uint8_t>((pop() & ~B) | U); if (!flag(I)) irqCounter_ = irqPending_ ? 2 : 0; break;
  case Op::CLC: setFlag(C, false); break;
  case Op::CLD: setFlag(D, false); break;
  case Op::CLI: setFlag(I, false); irqCounter_ = irqPending_ ? 2 : 0; break;
  case Op::CLV: setFlag(V, false); break;
  case Op::SEC: setFlag(C, true); break;
  case Op::SED: setFlag(D, true); break;
  case Op::SEI: setFlag(I, true); break;
  case Op::DEX: --state_.x; setZN(state_.x); break;
  case Op::DEY: --state_.y; setZN(state_.y); break;
  case Op::INX: ++state_.x; setZN(state_.x); break;
  case Op::INY: ++state_.y; setZN(state_.y); break;
  case Op::TAX: state_.x = state_.a; setZN(state_.x); break;
  case Op::TAY: state_.y = state_.a; setZN(state_.y); break;
  case Op::TSX: state_.x = state_.sp; setZN(state_.x); break;
  case Op::TXA: state_.a = state_.x; setZN(state_.a); break;
  case Op::TXS: state_.sp = state_.x; break;
  case Op::TYA: state_.a = state_.y; setZN(state_.a); break;
  case Op::AAC: state_.a &= read(); setZN(state_.a); setFlag(C, (state_.a & 0x80) != 0); break;
  case Op::ASR: state_.a &= read(); setFlag(C, (state_.a & 1) != 0); state_.a >>= 1; setZN(state_.a); break;
  case Op::ARR: { const auto value = static_cast<std::uint8_t>(state_.a & read()); state_.a = static_cast<std::uint8_t>((value >> 1) | (flag(C) ? 0x80 : 0)); setZN(state_.a); setFlag(C, (state_.a & 0x40) != 0); setFlag(V, ((state_.a >> 6) ^ (state_.a >> 5)) & 1); break; }
  case Op::ATX: state_.a = state_.x = read(); setZN(state_.a); break;
  case Op::AXS: { const auto operand = read(); const auto value = static_cast<std::uint8_t>(state_.a & state_.x); state_.x = static_cast<std::uint8_t>(value - operand); setFlag(C, value >= operand); setZN(state_.x); break; }
  case Op::ANE: state_.a = static_cast<std::uint8_t>((state_.a | 0xee) & state_.x & read()); setZN(state_.a); break;
  case Op::AHX: unstableStore(state_.a & state_.x); break;
  case Op::SHX: unstableStore(state_.x); break;
  case Op::SHY: unstableStore(state_.y); break;
  case Op::TAS: state_.sp = state_.a & state_.x; unstableStore(state_.sp); break;
  case Op::NOP: if (instruction.mode == Mode::ABX) extra += crossed; break;
  case Op::KIL: halted_ = true; break;
  }
  state_.status |= U;
  cycles_ = instruction.cycles + extra - 1;
  cycleFrame_ += static_cast<int>(instruction.cycles + extra);
}

} // namespace nes
