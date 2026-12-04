#include "../src/ppu.h"

#include <array>
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <vector>

class CpuMemory : public nes::CpuBus {
public:
  std::array<std::uint8_t, 65536> bytes{};
  std::uint32_t hash = 2166136261u;
  std::uint8_t read(std::uint16_t address) override { return bytes[address]; }
  void write(std::uint16_t address, std::uint8_t value) override {
    hash = (hash ^ ((static_cast<std::uint32_t>(address) << 8) | value)) * 16777619u;
    bytes[address] = value;
  }
};

int main() {
  {
    std::vector<std::uint8_t> rom(16 + 16384);
    rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
    rom[4] = 1; rom[6] = 0x40;
    nes::Cartridge cart;
    assert(cart.load(rom.data(), rom.size()) == NES_OK);
    nes::PpuBus bus(cart);
    CpuMemory memory;
    memory.bytes.fill(0xea);
    memory.bytes[0x8000] = 0x58;
    memory.bytes[0x8001] = 0x4c; memory.bytes[0x8002] = 1; memory.bytes[0x8003] = 0x80;
    memory.bytes[0x9000] = 0x4c; memory.bytes[0x9001] = 0; memory.bytes[0x9002] = 0x90;
    memory.bytes[0xfffc] = 0; memory.bytes[0xfffd] = 0x80;
    memory.bytes[0xfffe] = 0; memory.bytes[0xffff] = 0x90;
    memory.bytes[0x1fd] = 0;
    nes::Cpu cpu(memory);
    cpu.reset();
    nes::Ppu ppu(bus, cpu);
    ppu.reset();
    cart.writePrg(0xc000, 0);
    cart.writePrg(0xe001, 0);
    for (int dot = 0; dot < 1023; ++dot) {
      ppu.step();
      if (dot % 3 == 2) cpu.tick();
    }
    assert(memory.bytes[0x1fd] == 0);
    ppu.writeMask(0x08);
    for (int dot = 0; dot < 260; ++dot) {
      ppu.step();
      if (dot % 3 == 2) cpu.tick();
    }
    assert(memory.bytes[0x1fd] == 0);
    for (int dot = 0; dot < 30; ++dot) {
      ppu.step();
      if (dot % 3 == 2) cpu.tick();
    }
    assert(memory.bytes[0x1fd] == 0x80);
  }
  for (int mode = 0; mode < 3; ++mode) {
    std::vector<std::uint8_t> rom(16 + 16384);
    rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
    rom[4] = 1; rom[6] = 1;
    nes::Cartridge cart;
    assert(cart.load(rom.data(), rom.size()) == NES_OK);
    nes::PpuBus bus(cart);
    CpuMemory memory;
    memory.bytes.fill(0xea);
    memory.bytes[0x8000] = 0x4c;
    memory.bytes[0x8001] = 0x00;
    memory.bytes[0x8002] = 0x80;
    memory.bytes[0x9000] = 0x40;
    memory.bytes[0xfffa] = 0;
    memory.bytes[0xfffb] = 0x90;
    memory.bytes[0xfffc] = 0;
    memory.bytes[0xfffd] = 0x80;
    nes::Cpu cpu(memory);
    cpu.reset();
    nes::Ppu ppu(bus, cpu);
    ppu.reset();
    bus.reset();
    for (unsigned i = 0; i < 8192; ++i) {
      bus.write(static_cast<std::uint16_t>(i), static_cast<std::uint8_t>(i * 29 + (i >> 4) * 7 + mode * 11));
    }
    for (unsigned i = 0; i < 4096; ++i) {
      bus.write(static_cast<std::uint16_t>(0x2000 + i), static_cast<std::uint8_t>(i * 13 + (i >> 5) * 3));
    }
    for (unsigned i = 0; i < 32; ++i) bus.write(static_cast<std::uint16_t>(0x3f00 + i), static_cast<std::uint8_t>((i * 3) & 63));
    ppu.writeOamAddress(0);
    for (unsigned i = 0; i < 64; ++i) {
      ppu.writeOamData(static_cast<std::uint8_t>(i < 12 ? 15 : (i * 23) % 240));
      ppu.writeOamData(static_cast<std::uint8_t>(i * 7));
      ppu.writeOamData(static_cast<std::uint8_t>(i * 37));
      ppu.writeOamData(static_cast<std::uint8_t>(i * 13));
    }
    const std::uint8_t ctrl = mode == 0 ? 0x98 : (mode == 1 ? 0x20 : 0x80);
    ppu.writeCtrl(ctrl);
    ppu.writeMask(mode == 2 ? 0x08 : 0x1e);
    ppu.writeScroll(3);
    ppu.writeScroll(5);
    bool suppressed = false, enabled = false;
    std::uint32_t reads = 2166136261u;
    const auto noteRead = [&](std::uint8_t value) { reads = (reads ^ value) * 16777619u; };
    for (int i = 0; i < 200000; ++i) {
      if (i == 137) { ppu.writeScroll(0x33); ppu.writeScroll(0x9b); }
      if (i == 4012) { ppu.writeAddress(0x20); ppu.writeAddress(0x3f); ppu.writeData(0xb7); noteRead(ppu.readStatus()); }
      if (i == 24007) ppu.writeCtrl(ctrl ^ 0x30);
      if (i == 53000) ppu.writeMask(mode == 2 ? 0x0a : 0x1e);
      if (i == 89500) {
        bus.write(0x1012, 0xa5);
        ppu.writeOamAddress(0xf0);
        for (int j = 0; j < 20; ++j) ppu.writeOamData(static_cast<std::uint8_t>(j * 11));
      }
      if (i == 110000) {
        ppu.writeAddress(0x3f); ppu.writeAddress(0x05); noteRead(ppu.readData());
        ppu.writeAddress(0x20); ppu.writeAddress(0x01); noteRead(ppu.readData()); noteRead(ppu.readData());
      }
      if (i == 160000) {
        std::array<std::uint8_t, 256> page{};
        for (unsigned j = 0; j < page.size(); ++j) page[j] = static_cast<std::uint8_t>(j * 19);
        ppu.oamDma(page);
        noteRead(ppu.readOamData());
      }
      if (mode == 1 && !suppressed && ppu.scanline() == 241 && ppu.dot() == 1) {
        noteRead(ppu.readStatus());
        suppressed = true;
      }
      if (mode == 2 && !enabled && ppu.scanline() == 241 && ppu.dot() == 2) {
        ppu.writeCtrl(0);
        ppu.writeCtrl(0x80);
        enabled = true;
      }
      ppu.step();
      if ((i + 1) % 3 == 0) cpu.tick();
      if ((i + 1) % 30000 != 0 && i != 199999) continue;
      std::uint32_t frameHash = 2166136261u;
      for (const auto value : ppu.frame()) frameHash = (frameHash ^ value) * 16777619u;
      const auto& s = cpu.state();
      std::printf("%d,%d,%d,%d,%d,%d,%u,%u,%u,%u,%u,%u,%u,%u,%u\n",
                  mode, i + 1, ppu.scanline(), ppu.dot(), ppu.frameIndex(),
                  ppu.frameFinished(), ppu.status(), ppu.address(), frameHash,
                  reads, s.pc, s.sp, s.status, cpu.pendingCycles(), memory.hash);
    }
  }
}
