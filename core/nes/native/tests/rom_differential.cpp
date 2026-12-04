#include "../src/system_bus.h"

#include <cassert>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <vector>

class HeadlessDevices : public nes::CpuDevices {
public:
  std::uint8_t readPpu(std::uint8_t reg) override {
    if (reg != 2) return 0;
    status_ ^= 0x80;
    return status_;
  }
  void writePpu(std::uint8_t, std::uint8_t) override {}
  std::uint8_t readApuStatus() override { return 0; }
  void writeApu(std::uint8_t, std::uint8_t) override {}
  void startOamDma(std::uint8_t) override {}
  void batteryDirty() override {}
  void acknowledgeMapperIrq() override {}
private:
  std::uint8_t status_ = 0x80;
};

class TracingBus : public nes::SystemBus {
public:
  using nes::SystemBus::SystemBus;
  std::uint32_t hash = 2166136261u;
  unsigned writes = 0;
  void write(std::uint16_t address, std::uint8_t value) override {
    ++writes;
    hash = (hash ^ ((static_cast<std::uint32_t>(address) << 8) | value)) * 16777619u;
    nes::SystemBus::write(address, value);
  }
};

int main(int argc, char** argv) {
  assert(argc == 3);
  for (int romIndex = 0; romIndex < 2; ++romIndex) {
    std::ifstream file(argv[romIndex + 1], std::ios::binary);
    assert(file);
    const std::vector<std::uint8_t> bytes{
      std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
    nes::Cartridge cart;
    assert(cart.load(bytes.data(), bytes.size()) == NES_OK);
    nes::Controller p1, p2;
    HeadlessDevices devices;
    TracingBus bus(cart, p1, p2, devices);
    nes::Cpu cpu(bus);
    cpu.reset();
    for (unsigned tick = 1; tick <= 200000; ++tick) {
      cpu.tick();
      if (tick % 5000 != 0) continue;
      const auto& s = cpu.state();
      std::printf("%d,%u,%u,%u,%u,%u,%u,%u,%u,%u,%u\n",
                  romIndex, tick, s.pc, s.a, s.x, s.y, s.sp, s.status,
                  cpu.pendingCycles(), cpu.halted() ? 1 : 0, bus.hash);
    }
    assert(!cpu.halted());
    assert(bus.writes > 100);
  }
}
