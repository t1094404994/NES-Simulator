#include "../src/apu.h"

#include <cstdint>
#include <cstdio>
#include <cstring>

class TestBus : public nes::CpuBus {
public:
  std::uint32_t hash = 2166136261u;
  std::uint8_t read(std::uint16_t address) override {
    const auto value = static_cast<std::uint8_t>(address * 37 + (address >> 8) * 19);
    hash = (hash ^ ((static_cast<std::uint32_t>(address) << 8) | value)) * 16777619u;
    return value;
  }
  void write(std::uint16_t, std::uint8_t) override {}
};

int main() {
  for (int mode = 0; mode < 3; ++mode) {
    TestBus bus;
    nes::Cpu cpu(bus);
    cpu.reset();
    bus.hash = 2166136261u;
    nes::Apu apu(bus, cpu);
    apu.reset();
    int cycle = 0;
    const auto write = [&](int reg, int value) { apu.write(static_cast<std::uint8_t>(reg), static_cast<std::uint8_t>(value), cycle); };
    write(0x15, 0x1f); write(0x17, mode == 0 ? 0 : 0xc0);
    write(0, 0x9f); write(1, 0x8a); write(2, 0x40); write(3, 0x21);
    write(4, 0x5b); write(5, 0x91); write(6, 0x66); write(7, 0x39);
    write(8, 0xbf); write(10, 0x50); write(11, 0x28);
    write(12, 0x1c); write(14, 0x83); write(15, 0x30);
    write(0x10, mode == 2 ? 0xc3 : 0x43);
    write(0x11, 0x2a); write(0x12, 0xff); write(0x13, 0x04);
    std::uint32_t statusHash = 2166136261u;
    const auto readStatus = [&]() { statusHash = (statusHash ^ apu.readStatus()) * 16777619u; };
    for (int frame = 0; frame < 8; ++frame) {
      cycle = 1000; write(0, frame & 1 ? 0x2e : 0x9f);
      cycle = 3600; if (frame == 2) write(0x15, 0x1d);
      cycle = 7000; apu.step(cycle);
      cycle = 9000; write(14, frame & 1 ? 0x05 : 0x83); readStatus();
      cycle = 11000; if (frame == 3) write(0x17, 0x80);
      cycle = 14000; apu.step(cycle);
      cycle = 21000; apu.step(cycle);
      cycle = 28000; apu.step(cycle);
      readStatus();
      apu.finish();
      std::uint32_t sampleHash = 2166136261u;
      unsigned nonzero = 0;
      for (const auto sample : apu.samples()) {
        std::uint32_t bits;
        std::memcpy(&bits, &sample, sizeof(bits));
        sampleHash = (sampleHash ^ bits) * 16777619u;
        if (sample != 0) ++nonzero;
      }
      std::printf("%d,%d,%u,%u,%u,%u\n", mode, frame, sampleHash, nonzero, statusHash, bus.hash);
      if (frame == 4) apu.reset();
    }
  }
}
