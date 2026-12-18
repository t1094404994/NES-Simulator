#pragma once

#include <cstdint>

namespace nes {

class CpuBus {
public:
  virtual ~CpuBus() = default;
  virtual std::uint8_t read(std::uint16_t address) = 0;
  virtual void write(std::uint16_t address, std::uint8_t value) = 0;
};

struct CpuState {
  std::uint16_t pc = 0;
  std::uint8_t a = 0;
  std::uint8_t x = 0;
  std::uint8_t y = 0;
  std::uint8_t sp = 0xfd;
  std::uint8_t status = 0x24;
};

class Cpu {
public:
  explicit Cpu(CpuBus& bus) : bus_(bus) {}
  void reset();
  void tick();
  void dmaSleep();
  void requestNmi(unsigned delayInstructions = 0);
  void requestIrq();
  void clearIrq();
  const CpuState& state() const { return state_; }
  bool nmiPending() const { return nmiPending_; }
  unsigned irqLine() const { return irqCounter_; }
  void importArch(CpuState state, bool nmiPending, unsigned irqLine, int cycleFrame);
  unsigned pendingCycles() const { return halted_ ? 0 : cycles_; }
  bool halted() const { return halted_; }
  int cycleFrame() const { return cycleFrame_; }
  void finishFrame() { cycleFrame_ = 0; }

private:
  void tickInternal();
  std::uint8_t fetch();
  std::uint16_t fetchWord();
  void push(std::uint8_t value);
  std::uint8_t pop();
  void setFlag(std::uint8_t flag, bool value);
  bool flag(std::uint8_t flag) const;
  void setZN(std::uint8_t value);
  void interrupt(std::uint16_t vector);

  CpuBus& bus_;
  CpuState state_{};
  unsigned cycles_ = 0;
  unsigned nmiDelay_ = 0;
  unsigned irqCounter_ = 0;
  int cycleFrame_ = 0;
  std::uint64_t clockCount_ = 0;
  bool nmiPending_ = false;
  bool irqPending_ = false;
  bool halted_ = false;
};

} // namespace nes
