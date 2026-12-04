#include "test_devices.h"

#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <stdexcept>
#include <vector>

static bool run(const char* path) {
  std::ifstream file(path, std::ios::binary);
  if (!file) {
    std::fprintf(stderr, "Cannot open ROM: %s\n", path);
    return false;
  }
  const std::vector<std::uint8_t> bytes{
    std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
  nes::Cartridge cart;
  const auto status = cart.load(bytes.data(), bytes.size());
  if (status != NES_OK) {
    std::fprintf(stderr, "Cannot load ROM: %s (status %d)\n", path, status);
    return false;
  }
  nes::Controller p1, p2;
  TestDevices devices;
  nes::SystemBus bus(cart, p1, p2, devices);
  nes::Cpu cpu(bus);
  nes::PpuBus ppuBus(cart);
  nes::Ppu ppu(ppuBus, cpu);
  devices.ppu = &ppu;
  devices.cpu = &cpu;
  devices.bus = &bus;
  cpu.reset();
  ppu.reset();
  ppuBus.reset();
  for (int frame = 0; frame < 3000; ++frame) {
    const auto previous = ppu.frameFinished();
    while (ppu.frameFinished() == previous) {
      ppu.step(); ppu.step(); ppu.step();
      cpu.tick();
    }
    if (cart.readRam(0x6001) != 0xde || cart.readRam(0x6002) != 0xb0 ||
        cart.readRam(0x6003) != 0x61) continue;
    const auto code = cart.readRam(0x6000);
    if (code == 0x80) continue;
    std::printf("%s: %s (code %u)\n", code == 0 ? "PASS" : "FAIL", path, code);
    return code == 0;
  }
  std::fprintf(stderr, "TIMEOUT: %s\n", path);
  return false;
}

int main(int argc, char** argv) {
  if (argc < 2) {
    std::fprintf(stderr, "Expected at least one NESdev test ROM\n");
    return 2;
  }
  for (int i = 1; i < argc; ++i) {
    try {
      if (!run(argv[i])) return 1;
    } catch (const std::exception& error) {
      std::fprintf(stderr, "ERROR: %s: %s\n", argv[i], error.what());
      return 1;
    }
  }
}
