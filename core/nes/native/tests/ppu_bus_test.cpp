#include "../src/ppu_bus.h"

#include <cassert>
#include <cstdint>
#include <stdexcept>
#include <vector>

int main() {
  std::vector<std::uint8_t> rom(16 + 16384);
  rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
  rom[4] = 1;
  nes::Cartridge cart;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  nes::PpuBus bus(cart);
  bus.write(0x0000, 0x34);
  assert(bus.read(0x0000) == 0x34);
  bus.write(0x2000, 0x11);
  assert(bus.read(0x2400) == 0x11);
  bus.write(0x2800, 0x22);
  assert(bus.read(0x2c00) == 0x22);
  bus.write(0x3f10, 0x15);
  assert(bus.read(0x3f00) == 0x15);
  assert(bus.read(0x3f10) == 0);
  const auto epoch = bus.epoch();
  bus.write(0x4000, 0xff);
  assert(bus.epoch() == epoch);
  bus.reset();
  assert(bus.epoch() == epoch + 1);
  assert(bus.read(0x2000) == 0 && bus.read(0x3f00) == 0);
  assert(bus.read(0x0000) == 0x34);

  rom[6] = 1;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.reset();
  bus.write(0x2000, 0x4a);
  assert(bus.read(0x2800) == 0x4a && bus.read(0x2400) == 0);
  rom[6] = 8;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.reset();
  for (unsigned i = 0; i < 4; ++i) bus.write(static_cast<std::uint16_t>(0x2000 + i * 0x400), static_cast<std::uint8_t>(i + 1));
  for (unsigned i = 0; i < 4; ++i) assert(bus.read(static_cast<std::uint16_t>(0x2000 + i * 0x400)) == i + 1);

  rom[6] = 0x10;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.reset();
  const auto mapperEpoch = bus.epoch();
  for (int bit = 0; bit < 5; ++bit) cart.writePrg(0x8000, (0x1d >> bit) & 1);
  assert(bus.epoch() == mapperEpoch + 5);
  bus.write(0x2400, 0x5a);
  assert(bus.read(0x2000) == 0x5a && bus.read(0x2c00) == 0x5a);
  for (int bit = 0; bit < 5; ++bit) cart.writePrg(0x8000, (0x1c >> bit) & 1);
  bus.write(0x2000, 0x6b);
  assert(bus.read(0x2800) == 0x6b && bus.read(0x2400) == 0x6b);
  for (int bit = 0; bit < 5; ++bit) cart.writePrg(0x8000, (0x1d >> bit) & 1);
  assert(bus.read(0x2000) == 0x5a);

  rom[6] = 0x60; rom[7] = 0x70;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.reset();
  cart.writePrg(0x8000, 0);
  cart.writePrg(0x8001, 0x80);
  bus.write(0x2000, 0x12);
  bus.write(0x2800, 0x34);
  assert(bus.read(0x2400) == 0x12 && bus.read(0x2c00) == 0x34);
  cart.writePrg(0xa000, 1);
  assert(bus.read(0x2000) == 0x12 && bus.read(0x2800) == 0x34);
  cart.writePrg(0x8000, 0x82);
  cart.writePrg(0x8001, 0x80);
  assert(bus.read(0x2000) == 0x12 && bus.read(0x2400) == 0x34);

  nes::OamRam oam;
  oam.write(0, 12); oam.write(1, 3); oam.write(2, 0xe2); oam.write(3, 42);
  const auto small = oam.sprite(0, false);
  const auto tall = oam.sprite(0, true);
  assert(small.x == 42 && small.y == 12 && small.patternAddress == 48);
  assert(tall.patternAddress == 0x1020 && tall.palette == 2);
  assert(tall.behindBackground && tall.flipX && tall.flipY);
  oam.reset();
  assert(oam.read(0) == 0);
  bool rejected = false;
  try { oam.sprite(64, false); } catch (const std::out_of_range&) { rejected = true; }
  assert(rejected);
}
