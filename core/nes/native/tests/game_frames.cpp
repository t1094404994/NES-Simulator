#include "test_devices.h"

#include <cstdio>
#include <fstream>
#include <iterator>
#include <vector>

class TraceBus : public nes::SystemBus {
public:
  using nes::SystemBus::SystemBus;
  std::uint32_t hash = 2166136261u;
  void write(std::uint16_t address, std::uint8_t value) override {
    hash = (hash ^ ((static_cast<std::uint32_t>(address) << 8) | value)) * 16777619u;
    nes::SystemBus::write(address, value);
  }
};

int main(int argc, char** argv) {
  if (argc != 3) {
    std::fprintf(stderr, "Expected two Mapper 0 ROM paths\n");
    return 2;
  }
  for (int i = 0; i < 2; ++i) {
    std::ifstream file(argv[i + 1], std::ios::binary);
    if (!file) {
      std::fprintf(stderr, "Cannot open ROM: %s\n", argv[i + 1]);
      return 1;
    }
    const std::vector<std::uint8_t> bytes{
      std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
    nes::Cartridge cart;
    if (cart.load(bytes.data(), bytes.size()) != NES_OK) {
      std::fprintf(stderr, "Cannot load ROM: %s\n", argv[i + 1]);
      return 1;
    }
    nes::Controller p1, p2;
    TestDevices devices;
    TraceBus bus(cart, p1, p2, devices);
    nes::Cpu cpu(bus);
    nes::PpuBus ppuBus(cart);
    nes::Ppu ppu(ppuBus, cpu);
    devices.ppu = &ppu; devices.cpu = &cpu; devices.bus = &bus;
    cpu.reset();
    ppu.reset();
    ppuBus.reset();
    for (int frame = 0; frame < 20; ++frame) {
      const auto previous = ppu.frameFinished();
      while (ppu.frameFinished() == previous) {
        ppu.step(); ppu.step(); ppu.step();
        cpu.tick();
      }
      std::uint32_t frameHash = 2166136261u;
      for (const auto value : ppu.frame()) frameHash = (frameHash ^ value) * 16777619u;
      const auto& s = cpu.state();
      std::printf("%d,%d,%u,%u,%u,%u,%u,%u,%u,%d,%d,%u,%u,%u\n",
                  i, frame, s.pc, s.a, s.x, s.y, s.sp, s.status,
                  cpu.pendingCycles(), ppu.scanline(), ppu.dot(), frameHash,
                  bus.hash, devices.dmaCount);
    }
  }
}
