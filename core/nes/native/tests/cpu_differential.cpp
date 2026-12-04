#include "../src/cpu.h"

#include <array>
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <utility>
#include <vector>

class TestBus : public nes::CpuBus {
public:
  std::array<std::uint8_t, 65536> bytes{};
  std::vector<std::pair<std::uint16_t, std::uint8_t>> writes;
  std::uint8_t read(std::uint16_t address) override { return bytes[address]; }
  void write(std::uint16_t address, std::uint8_t value) override {
    bytes[address] = value;
    writes.emplace_back(address, value);
  }
};

static unsigned instruction(nes::Cpu& cpu) {
  unsigned cycles = 1;
  cpu.tick();
  while (cpu.pendingCycles() != 0) {
    cpu.tick();
    ++cycles;
  }
  return cycles;
}

static void testInterrupts() {
  TestBus bus;
  bus.bytes[0xfffc] = 0;
  bus.bytes[0xfffd] = 0x80;
  bus.bytes[0xfffa] = 0;
  bus.bytes[0xfffb] = 0x90;
  bus.bytes[0xfffe] = 0;
  bus.bytes[0xffff] = 0xa0;
  bus.bytes[0x8000] = 0x58; // CLI
  bus.bytes[0x8001] = 0xea; // NOP
  nes::Cpu cpu(bus);
  cpu.reset();
  cpu.requestIrq();
  assert(instruction(cpu) == 2);
  cpu.requestNmi();
  assert(instruction(cpu) == 7);
  assert(cpu.state().pc == 0x9000);
  assert(bus.bytes[0x1fd] == 0x80 && bus.bytes[0x1fc] == 0x01);
  assert((bus.bytes[0x1fb] & 0x10) == 0);
  cpu.clearIrq();

  cpu.reset();
  cpu.requestNmi(1);
  assert(instruction(cpu) == 2);
  assert(cpu.state().pc == 0x8001);
  assert(instruction(cpu) == 7);
  assert(cpu.state().pc == 0x9000);

  cpu.reset();
  cpu.requestIrq();
  assert(instruction(cpu) == 2);
  assert(instruction(cpu) == 2);
  assert(cpu.state().pc == 0x8002);
  assert(instruction(cpu) == 7);
  assert(cpu.state().pc == 0xa000);
}

int main() {
  testInterrupts();
  for (unsigned seed = 0; seed < 6; ++seed) {
    for (unsigned opcode = 0; opcode < 256; ++opcode) {
      TestBus bus;
      for (unsigned i = 0; i < bus.bytes.size(); ++i) {
        bus.bytes[i] = static_cast<std::uint8_t>(i * 17 + (i >> 8) * 13 + seed * 23);
      }
      const std::uint8_t values[] = {0, 1, 0x7f, 0x80, 0xff, 0x32};
      const std::uint8_t program[] = {
        0xa9, static_cast<std::uint8_t>((seed & 1 ? 1 : 0) | (seed & 2 ? 0x40 : 0)),
        0x48, 0x28, 0xa9, values[seed],
        0xa2, static_cast<std::uint8_t>(0xfd - seed), 0x9a,
        0xa2, values[(seed + 2) % 6], 0xa0, values[(seed + 4) % 6],
        0x4c, 0xfd, 0x80
      };
      for (unsigned i = 0; i < sizeof(program); ++i) bus.bytes[0x8000 + i] = program[i];
      bus.bytes[0x80fd] = static_cast<std::uint8_t>(opcode);
      bus.bytes[0x80fe] = seed & 1 ? 0xff : 0x10;
      bus.bytes[0x80ff] = 0x40;
      bus.bytes[0xfffc] = 0;
      bus.bytes[0xfffd] = 0x80;
      nes::Cpu cpu(bus);
      cpu.reset();
      for (int i = 0; i < 9; ++i) instruction(cpu);
      assert(cpu.state().pc == 0x80fd);
      bus.writes.clear();
      const auto cycles = instruction(cpu);
      const auto& s = cpu.state();
      std::printf("%u,%u,%u,%u,%u,%u,%u,%u,%u,%u", seed, opcode, s.pc, s.a,
                  s.x, s.y, s.sp, s.status, cycles, cpu.halted() ? 1 : 0);
      for (const auto& write : bus.writes) {
        std::printf(",%u:%u", write.first, write.second);
      }
      std::puts("");
    }
  }
}
