#include "../src/cartridge.h"

#include <cassert>
#include <cstdint>
#include <fstream>
#include <iterator>
#include <vector>

static std::vector<std::uint8_t> readRom(const char* path) {
  std::ifstream file(path, std::ios::binary);
  assert(file);
  return {std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
}

static void writeRegister(nes::Cartridge& cart, std::uint16_t address, std::uint8_t value) {
  for (int bit = 0; bit < 5; ++bit) cart.writePrg(address, (value >> bit) & 1);
}

static std::vector<std::uint8_t> bankedRom(std::uint8_t mapper, bool chrRom = true) {
  std::vector<std::uint8_t> rom(16 + 8 * 16384 + (chrRom ? 4 * 8192 : 0));
  rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
  rom[4] = 8; rom[5] = chrRom ? 4 : 0;
  rom[6] = static_cast<std::uint8_t>(mapper << 4);
  rom[7] = mapper & 0xf0;
  for (int bank = 0; bank < 8; ++bank) {
    rom[16 + bank * 16384] = static_cast<std::uint8_t>(bank);
    rom[16 + bank * 16384 + 8192] = static_cast<std::uint8_t>(0x80 + bank);
    if (chrRom) {
      for (int slot = 0; slot < 4; ++slot) {
        rom[16 + 8 * 16384 + bank * 4096 + slot * 1024] =
            static_cast<std::uint8_t>(0x40 + bank + slot * 8);
      }
    }
  }
  return rom;
}

static void testMmc3Windows() {
  for (const std::uint8_t mapper : {4, 74, 118}) {
    std::vector<std::uint8_t> rom(16 + 64 * 16384 + 4 * 8192);
    rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
    rom[4] = 64; rom[5] = 4;
    rom[6] = static_cast<std::uint8_t>(mapper << 4);
    rom[7] = mapper & 0xf0;
    for (int bank = 0; bank < 128; ++bank) {
      rom[16 + bank * 8192] = static_cast<std::uint8_t>(bank);
      rom[16 + bank * 8192 + 8191] = static_cast<std::uint8_t>(bank);
    }
    const int chrStart = 16 + 64 * 16384;
    for (int bank = 0; bank < 32; ++bank) {
      rom[chrStart + bank * 1024] = static_cast<std::uint8_t>(bank);
      rom[chrStart + bank * 1024 + 1023] = static_cast<std::uint8_t>(bank);
    }
    constexpr std::array<int, 8> regs{{6, 14, 19, 21, 30, 7, 111, 250}};
    for (const int mode : {0, 0x40, 0x80, 0xc0}) {
      nes::Cartridge cart;
      assert(cart.load(rom.data(), rom.size()) == NES_OK);
      for (int reg = 0; reg < 8; ++reg) {
        cart.writePrg(0x8000, static_cast<std::uint8_t>(mode | reg));
        cart.writePrg(0x8001, static_cast<std::uint8_t>(regs[reg]));
      }
      for (const int outer : {-1, 4, 0}) {
        if (outer >= 0) cart.writeExpansion(0x5000, static_cast<std::uint8_t>(outer));
        const int outerBank = outer == 4 ? 64 : 0;
        const int last = outer < 0 ? 127 : outerBank | 63;
        const std::array<int, 4> prg{{
            mode & 0x40 ? last - 1 : regs[6], regs[7],
            mode & 0x40 ? regs[6] : last - 1, last,
        }};
        for (int slot = 0; slot < 4; ++slot) {
          const int bank = (outer < 0 ? prg[slot] : outerBank | (prg[slot] & 63)) % 128;
          for (const int offset : {0, 8191}) {
            assert(cart.readPrg(static_cast<std::uint16_t>(0x8000 + slot * 8192 + offset)) == bank);
          }
        }
        for (int slot = 0; slot < 8; ++slot) {
          const int logical = mode & 0x80 ? (slot + 4) & 7 : slot;
          const int bank = logical < 4 ? regs[logical / 2] + (logical & 1) : regs[logical - 2];
          for (const int offset : {0, 1023}) {
            assert(cart.readChr(static_cast<std::uint16_t>(slot * 1024 + offset)) == bank % 32);
          }
        }
      }
    }
  }
}

int main() {
  testMmc3Windows();
  const auto rom = readRom("../../source/SuperMarioBros.nes");
  nes::Cartridge cart;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  assert(cart.readPrg(0x8000) == rom[16]);
  assert(cart.readPrg(0xffff) == rom[16 + 32767]);
  assert(cart.readChr(0) == rom[16 + 32768]);
  const auto chr = cart.readChr(0);
  cart.writeChr(0, chr ^ 0xff);
  assert(cart.readChr(0) == chr);
  assert(cart.mirroring() == 1);
  assert(!cart.hasBattery());
  cart.writeRam(0x6000, 0x5a);
  assert(cart.readRam(0x6000) == 0x5a);

  auto shortRom = rom;
  shortRom.pop_back();
  assert(cart.load(shortRom.data(), shortRom.size()) == NES_INVALID_ROM);
  assert(cart.readRam(0x6000) == 0x5a);
  auto unsupported = rom;
  unsupported[6] |= 0x50;
  assert(cart.load(unsupported.data(), unsupported.size()) == NES_UNSUPPORTED_ROM);
  assert(cart.readPrg(0x8000) == rom[16]);
  unsupported = rom;
  unsupported[7] = 0x08;
  assert(cart.load(unsupported.data(), unsupported.size()) == NES_UNSUPPORTED_ROM);

  std::vector<std::uint8_t> ramRom(16 + 512 + 16384);
  ramRom[0] = 'N';
  ramRom[1] = 'E';
  ramRom[2] = 'S';
  ramRom[3] = 0x1a;
  ramRom[4] = 1;
  ramRom[6] = 0x0e;
  ramRom[16] = 0x37;
  ramRom[16 + 512] = 0x42;
  assert(cart.load(ramRom.data(), ramRom.size()) == NES_OK);
  assert(cart.readPrg(0x8000) == 0x42);
  assert(cart.readPrg(0xc000) == 0x42);
  assert(cart.readRam(0x7000) == 0x37);
  assert(cart.hasBattery());
  assert(cart.mirroring() == 8);
  cart.writeChr(0x1fff, 0x76);
  assert(cart.readChr(0x1fff) == 0x76);

  std::vector<std::uint8_t> mmc1(16 + 4 * 16384 + 2 * 8192);
  mmc1[0] = 'N'; mmc1[1] = 'E'; mmc1[2] = 'S'; mmc1[3] = 0x1a;
  mmc1[4] = 4; mmc1[5] = 2; mmc1[6] = 0x10;
  for (int bank = 0; bank < 4; ++bank) {
    mmc1[16 + bank * 16384] = static_cast<std::uint8_t>(bank);
    mmc1[16 + 4 * 16384 + bank * 4096] = static_cast<std::uint8_t>(0x40 + bank);
  }
  assert(cart.load(mmc1.data(), mmc1.size()) == NES_OK);
  assert(cart.readPrg(0x8000) == 0 && cart.readPrg(0xc000) == 3);
  writeRegister(cart, 0xe000, 2);
  assert(cart.readPrg(0x8000) == 2 && cart.readPrg(0xc000) == 3);
  writeRegister(cart, 0x8000, 0x08);
  writeRegister(cart, 0xe000, 1);
  assert(cart.readPrg(0x8000) == 0 && cart.readPrg(0xc000) == 1);
  writeRegister(cart, 0x8000, 0x00);
  writeRegister(cart, 0xe000, 2);
  assert(cart.readPrg(0x8000) == 2 && cart.readPrg(0xc000) == 3);
  writeRegister(cart, 0xa000, 1);
  assert(cart.readChr(0) == 0x42 && cart.readChr(0x1000) == 0x43);
  writeRegister(cart, 0x8000, 0x1f);
  writeRegister(cart, 0xa000, 2);
  writeRegister(cart, 0xc000, 3);
  assert(cart.readChr(0) == 0x42 && cart.readChr(0x1000) == 0x43);
  assert(cart.mirroring() == 0);
  cart.writePrg(0xe000, 1);
  cart.writePrg(0xe000, 1);
  cart.writePrg(0xe000, 0x80);
  writeRegister(cart, 0xe000, 1);
  assert(cart.readPrg(0x8000) == 1 && cart.readPrg(0xc000) == 3);
  mmc1.pop_back();
  assert(cart.load(mmc1.data(), mmc1.size()) == NES_INVALID_ROM);
  assert(cart.readPrg(0x8000) == 1);

  auto test = bankedRom(2);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0x0b);
  assert(cart.readPrg(0x8000) == 3 && cart.readPrg(0xc000) == 7);
  assert(!cart.routes6000() && !cart.hasBattery());

  test = bankedRom(3);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 3);
  assert(cart.readPrg(0x8000) == 0 && cart.readPrg(0xc000) == 1);
  assert(cart.readChr(0) == 0x46 && cart.readChr(0x1000) == 0x47);

  test = bankedRom(7);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0x12);
  assert(cart.readPrg(0x8000) == 4 && cart.readPrg(0xc000) == 5);
  assert(cart.mirroring() == 10);
  cart.writeChr(0, 0x99);
  assert(cart.readChr(0) == 0x99);
  cart.writePrg(0x8000, 0);
  assert(cart.mirroring() == 9);

  test = bankedRom(9);
  test[16 + 8 * 16384 + 1 * 4096 + 0xfe8] = 0xa1;
  test[16 + 8 * 16384 + 2 * 4096 + 0xfd8] = 0xa2;
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0xa000, 5);
  cart.writePrg(0xb000, 1);
  cart.writePrg(0xc000, 2);
  cart.writePrg(0xd000, 3);
  cart.writePrg(0xe000, 4);
  cart.writePrg(0xf000, 1);
  assert(cart.readPrg(0x8000) == 0x82 && cart.readPrg(0xa000) == 0x86);
  assert(cart.readPrg(0xc000) == 7 && cart.readPrg(0xe000) == 0x87);
  assert(cart.readChr(0) == 0x41 && cart.readChr(0x1000) == 0x43);
  assert(cart.readChr(0x0fe8) == 0xa1 && cart.readChr(0) == 0x42);
  assert(cart.readChr(0x0fd8) == 0xa2 && cart.readChr(0) == 0x41);
  cart.readChr(0x1fe8);
  assert(cart.readChr(0x1000) == 0x44);
  assert(cart.mirroring() == 0);

  test = bankedRom(11);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0x23);
  assert(cart.readPrg(0x8000) == 4 && cart.readChr(0) == 0x46);

  test = bankedRom(33);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0x44);
  cart.writePrg(0x8001, 5);
  cart.writePrg(0x8002, 3);
  cart.writePrg(0xa000, 9);
  assert(cart.readPrg(0x8000) == 2 && cart.readPrg(0xa000) == 0x82);
  assert(cart.readPrg(0xc000) == 7 && cart.readPrg(0xe000) == 0x87);
  assert(cart.readChr(0) == 0x51 && cart.readChr(0x400) == 0x59);
  assert(cart.readChr(0x1000) == 0x4a && cart.mirroring() == 0);
  test = bankedRom(33, false);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0xa000, 1);
  cart.writeChr(0x1000, 0x9a);
  assert(cart.readChr(0x400) == 0x9a);

  test = bankedRom(34);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  assert(cart.routes6000());
  cart.writePrg(0x8000, 3);
  assert(cart.readPrg(0x8000) == 0);
  cart.writeRam(0x7ffd, 2);
  cart.writeRam(0x7ffe, 3);
  cart.writeRam(0x7fff, 5);
  assert(cart.readPrg(0x8000) == 4 && cart.readChr(0) == 0x43 && cart.readChr(0x1000) == 0x45);
  assert(cart.readRam(0x7ffd) == 0);
  test = bankedRom(34, false);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  assert(!cart.routes6000());
  cart.writePrg(0x8000, 3);
  assert(cart.readPrg(0x8000) == 6);
  cart.writeChr(0x1000, 0x66);
  assert(cart.readChr(0x1000) == 0x66);

  test = bankedRom(66);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0x31);
  assert(cart.readPrg(0x8000) == 6 && cart.readChr(0) == 0x42);

  test = bankedRom(71);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 3);
  assert(cart.readPrg(0x8000) == 0);
  cart.writePrg(0xc000, 3);
  cart.writePrg(0x9000, 0x10);
  assert(cart.readPrg(0x8000) == 3 && cart.readPrg(0xc000) == 7 && cart.mirroring() == 10);
  cart.writeChr(0, 0x7a);
  assert(cart.readChr(0) == 0x7a);

  test = bankedRom(75);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 5);
  cart.writePrg(0xa000, 6);
  cart.writePrg(0xc000, 7);
  cart.writePrg(0x9000, 7);
  cart.writePrg(0xe000, 3);
  cart.writePrg(0xf000, 5);
  assert(cart.readPrg(0x8000) == 0x82 && cart.readPrg(0xa000) == 3);
  assert(cart.readPrg(0xc000) == 0x83 && cart.readPrg(0xe000) == 0x87);
  assert(cart.readChr(0) == 0x43 && cart.readChr(0x1000) == 0x45);
  assert(cart.mirroring() == 0);

  test = bankedRom(87);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writeRam(0x6000, 1);
  assert(cart.readChr(0) == 0x44 && cart.readRam(0x6000) == 0);

  test = bankedRom(140);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writeRam(0x6000, 0x32);
  assert(cart.readPrg(0x8000) == 6 && cart.readChr(0) == 0x44);
  assert(cart.readRam(0x6000) == 0);
  test[4] = 1;
  assert(cart.load(test.data(), test.size()) == NES_UNSUPPORTED_ROM);
  assert(cart.readPrg(0x8000) == 6);

  test = bankedRom(4);
  test[6] |= 2;
  assert(cart.load(test.data(), test.size()) == NES_OK);
  assert(cart.hasBattery() && cart.hasRam());
  assert(cart.readPrg(0x8000) == 0 && cart.readPrg(0xa000) == 0x80);
  assert(cart.readPrg(0xc000) == 7 && cart.readPrg(0xe000) == 0x87);
  cart.writePrg(0x8000, 6);
  cart.writePrg(0x8001, 5);
  cart.writePrg(0x8000, 0x46);
  assert(cart.readPrg(0x8000) == 7 && cart.readPrg(0xc000) == 0x82);
  cart.writePrg(0x8000, 0);
  cart.writePrg(0x8001, 7);
  assert(cart.readChr(0) == 0x51 && cart.readChr(0x400) == 0x59);
  cart.writePrg(0x8000, 0x80);
  assert(cart.readChr(0x1000) == 0x51 && cart.readChr(0x1400) == 0x59);
  cart.writePrg(0xc000, 2);
  cart.writePrg(0xc001, 0);
  cart.writePrg(0xe001, 0);
  assert(!cart.clockMapperIrq() && !cart.clockMapperIrq() && cart.clockMapperIrq());
  assert(!cart.clockMapperIrq());
  cart.writePrg(0xc001, 0);
  assert(!cart.clockMapperIrq() && !cart.clockMapperIrq() && cart.clockMapperIrq());
  cart.writePrg(0xe000, 0);
  assert(!cart.clockMapperIrq());

  test = bankedRom(4, false);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 2);
  cart.writePrg(0x8001, 1);
  cart.writeChr(0x1000, 0x7d);
  assert(cart.readChr(0x400) == 0x7d);

  test = bankedRom(74);
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writePrg(0x8000, 0);
  cart.writePrg(0x8001, 8);
  cart.writeChr(0x23, 0x9b);
  assert(cart.readChr(0x23) == 0x9b);
  cart.writePrg(0x8000, 0x80);
  assert(cart.readChr(0x1023) == 0x9b);
  cart.writePrg(0x8001, 4);
  assert(cart.readChr(0x1023) != 0x9b);

  std::vector<std::uint8_t> large(16 + 64 * 16384);
  large[0] = 'N'; large[1] = 'E'; large[2] = 'S'; large[3] = 0x1a;
  large[4] = 64; large[6] = 0x40;
  for (int bank = 0; bank < 128; ++bank) large[16 + bank * 8192] = bank;
  assert(cart.load(large.data(), large.size()) == NES_OK);
  assert(cart.readPrg(0xe000) == 127);
  cart.writeExpansion(0x5000, 0);
  assert(cart.readPrg(0xe000) == 63);
  cart.writeExpansion(0x5000, 4);
  assert(cart.readPrg(0x8000) == 64 && cart.readPrg(0xe000) == 127);

  for (const std::uint8_t mapper : {23, 25}) {
    test = bankedRom(mapper);
    assert(cart.load(test.data(), test.size()) == NES_OK);
    cart.writePrg(0x8000, 4);
    cart.writePrg(0xa000, 5);
    assert(cart.readPrg(0x8000) == 2 && cart.readPrg(0xa000) == 0x82);
    cart.writePrg(0xb000, 2);
    cart.writePrg(mapper == 23 ? 0xb002 : 0xb001, 1);
    assert(cart.readChr(0) == 0x54);
    cart.writePrg(0x9000, 3);
    assert(cart.mirroring() == 10);
    cart.writePrg(0xf000, 0x0e);
    cart.writePrg(mapper == 23 ? 0xf002 : 0xf001, 0x0f);
    cart.writePrg(mapper == 23 ? 0xf001 : 0xf002, 7);
    assert(cart.takeIrqAcknowledgement());
    assert(!cart.clockMapperCpu() && cart.clockMapperCpu());
    cart.writePrg(0xf003, 0);
    assert(cart.takeIrqAcknowledgement());
    assert(!cart.clockMapperCpu() && cart.clockMapperCpu());
    cart.writePrg(0xf000, 0x0f);
    cart.writePrg(mapper == 23 ? 0xf001 : 0xf002, 2);
    for (int i = 0; i < 113; ++i) assert(!cart.clockMapperCpu());
    assert(cart.clockMapperCpu());
  }

  test = bankedRom(69);
  test[6] |= 2;
  assert(cart.load(test.data(), test.size()) == NES_OK);
  const auto command = [&](std::uint8_t reg, std::uint8_t value) {
    cart.writePrg(0x8000, reg);
    cart.writePrg(0xa000, value);
  };
  command(0, 5);
  assert(cart.readChr(0) == 0x49);
  command(9, 5);
  assert(cart.readPrg(0x8000) == 0x82);
  command(8, 4);
  assert(cart.readRam(0x6000) == 2);
  cart.writeRam(0x6000, 0x5a);
  assert(cart.readRam(0x6000) == 2);
  command(8, 0x40);
  cart.writeRam(0x6000, 0x5a);
  command(8, 0xc0);
  cart.writeRam(0x6000, 0x71);
  assert(cart.readRam(0x6000) == 0x5a);
  command(12, 2);
  assert(cart.mirroring() == 9);
  command(14, 2);
  command(15, 0);
  command(13, 0x81);
  assert(cart.takeIrqAcknowledgement());
  assert(!cart.clockMapperCpu() && !cart.clockMapperCpu() && cart.clockMapperCpu());
  command(13, 0);
  assert(cart.takeIrqAcknowledgement() && !cart.clockMapperCpu());
  command(14, 0);
  command(15, 0);
  command(13, 0x80);
  assert(!cart.clockMapperCpu());
  command(13, 0x81);
  assert(!cart.clockMapperCpu());

  test = bankedRom(16, false);
  test[6] |= 2;
  assert(cart.load(test.data(), test.size()) == NES_OK);
  cart.writeRam(0x6008, 3);
  assert(cart.readPrg(0x8000) == 3 && cart.readPrg(0xc000) == 7);
  cart.writePrg(0x8001, 2);
  cart.writeChr(0x400, 0x7a);
  cart.writePrg(0x8000, 2);
  assert(cart.readChr(0) == 0x7a);
  cart.writePrg(0x800b, 2);
  cart.writePrg(0x800c, 0);
  cart.writeRam(0x600a, 1);
  assert(cart.takeIrqAcknowledgement());
  assert(!cart.clockMapperCpu() && cart.clockMapperCpu() && !cart.clockMapperCpu());
  cart.writePrg(0x800b, 0);
  cart.writePrg(0x800a, 1);
  assert(cart.clockMapperCpu() && !cart.clockMapperCpu());
}
