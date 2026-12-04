#include "../src/system_bus.h"

#include <cassert>
#include <cstdint>
#include <vector>

class Devices : public nes::CpuDevices {
public:
  int readReg = -1;
  int writeReg = -1;
  int writeValue = -1;
  int apuReg = -1;
  int dmaPage = -1;
  int dirty = 0;
  int irqAcknowledgements = 0;
  std::uint8_t readPpu(std::uint8_t reg) override { readReg = reg; return 0x84; }
  void writePpu(std::uint8_t reg, std::uint8_t value) override { writeReg = reg; writeValue = value; }
  std::uint8_t readApuStatus() override { return 0x55; }
  void writeApu(std::uint8_t reg, std::uint8_t value) override { apuReg = reg; writeValue = value; }
  void startOamDma(std::uint8_t page) override { dmaPage = page; }
  void batteryDirty() override { ++dirty; }
  void acknowledgeMapperIrq() override { ++irqAcknowledgements; }
};

int main() {
  std::vector<std::uint8_t> rom(16 + 16384);
  rom[0] = 'N'; rom[1] = 'E'; rom[2] = 'S'; rom[3] = 0x1a;
  rom[4] = 1; rom[6] = 2; rom[16] = 0x73;
  nes::Cartridge cart;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  nes::Controller p1, p2;
  Devices devices;
  nes::SystemBus bus(cart, p1, p2, devices);

  bus.write(0x0001, 0x35);
  assert(bus.read(0x1801) == 0x35);
  assert(bus.readPage(0x18)[1] == 0x35);
  assert(bus.read(0x2000) == 0x35);
  assert(bus.read(0x200a) == 0x84 && devices.readReg == 2);
  bus.write(0x3fff, 0xa2);
  assert(devices.writeReg == 7 && devices.writeValue == 0xa2);
  assert(bus.read(0x4015) == 0x55);
  bus.write(0x4002, 0x46);
  assert(devices.apuReg == 2 && devices.writeValue == 0x46);
  bus.write(0x4014, 3);
  assert(devices.dmaPage == 3);
  p1.setButton(nes::Button::A, true);
  p2.setButton(nes::Button::B, true);
  bus.write(0x4016, 1);
  bus.write(0x4016, 0);
  assert(bus.read(0x4016) == 0x41);
  assert(bus.read(0x4017) == 0x40);
  assert(bus.read(0x4017) == 0x41);
  bus.write(0x6000, 0x5a);
  bus.write(0x6000, 0x5a);
  assert(bus.read(0x6000) == 0x5a && devices.dirty == 1);
  assert(bus.read(0x8000) == 0x73 && bus.read(0xc000) == 0x73);

  rom[6] = 0x20;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.write(0x0000, 0xa5);
  assert(bus.read(0x6000) == 0xa5);
  bus.write(0x6000, 0x32);
  assert(bus.read(0x6000) == 0x32 && devices.dirty == 1);

  rom.resize(16 + 32768 + 2 * 8192);
  rom[4] = 2; rom[5] = 2;
  rom[16 + 32768 + 8192] = 0x71;
  rom[6] = 0xc2; rom[7] = 0x80;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.write(0x6000, 0x21);
  assert(bus.read(0x6000) == 0 && devices.dirty == 1);
  assert(cart.readChr(0) == 0x71);
  assert(!cart.hasBattery());

  rom[6] = 0x42; rom[7] = 0;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  bus.write(0x6000, 0x43);
  assert(devices.dirty == 2 && bus.read(0x6000) == 0x43);
  bus.write(0xa001, 0xc0);
  bus.write(0x6000, 0x44);
  assert(devices.dirty == 2 && bus.read(0x6000) == 0x43);
  bus.write(0xa001, 0);
  bus.write(0x6000, 0x55);
  assert(devices.dirty == 2 && bus.read(0x6000) == 0);
  assert(bus.readPage(0x60)[0] == 0x43);
  bus.write(0xa001, 0x80);
  assert(bus.read(0x6000) == 0x43);
  bus.write(0xe001, 0);
  assert(devices.irqAcknowledgements == 0);
  bus.write(0xe000, 0);
  assert(devices.irqAcknowledgements == 1);

  rom[6] = 0x02; rom[7] = 0x10;
  assert(cart.load(rom.data(), rom.size()) == NES_OK);
  const auto pin = [&](bool scl, bool sda) {
    bus.write(0x600d, (scl ? 0x20 : 0) | (sda ? 0x40 : 0));
  };
  const auto byte = [&](std::uint8_t value) {
    for (int bit = 7; bit >= 0; --bit) {
      pin(false, (value >> bit) & 1);
      pin(true, (value >> bit) & 1);
    }
    assert(bus.read(0x600d) == 0x10);
    pin(false, true);
    assert(bus.read(0x600d) == 0);
    pin(true, true);
    assert(bus.read(0x600d) == 0);
    pin(false, true);
  };
  const auto start = [&]() { pin(false, true); pin(true, true); pin(true, false); };
  const auto stop = [&]() { pin(false, false); pin(true, false); pin(true, true); };
  const auto readByte = [&](bool ack) {
    std::uint8_t result = 0;
    for (int bit = 0; bit < 8; ++bit) {
      pin(false, true);
      pin(true, true);
      result = static_cast<std::uint8_t>((result << 1) | ((bus.read(0x600d) >> 4) & 1));
      pin(false, true);
    }
    pin(false, !ack);
    pin(true, !ack);
    pin(false, !ack);
    return result;
  };
  pin(true, true); pin(true, false);
  byte(0xa0); byte(0xff); byte(0x44); byte(0x33);
  stop();
  assert(devices.dirty == 4);
  std::uint8_t save[256]{};
  std::size_t saveSize = 0;
  assert(cart.saveSize(&saveSize) == NES_OK && saveSize == 256);
  assert(cart.exportSave(save, sizeof(save)) == NES_OK && save[255] == 0x44 && save[0] == 0x33);
  start();
  byte(0xa0); byte(0xff); byte(0x44);
  stop();
  assert(devices.dirty == 4);
  save[1] = 0x7e;
  assert(cart.importSave(save, sizeof(save)) == NES_OK);
  start();
  byte(0xa0); byte(0xff);
  start();
  byte(0xa1);
  assert(readByte(true) == 0x44);
  assert(readByte(true) == 0x33);
  assert(readByte(false) == 0x7e);
  stop();
  assert(bus.read(0x600d) == 0x10 && devices.dirty == 4);
  start();
  byte(0xa1);
  assert(readByte(false) == 0);
  stop();
  assert(devices.dirty == 4);
  start();
  for (int bit = 7; bit >= 0; --bit) {
    pin(false, (0xa2 >> bit) & 1);
    pin(true, (0xa2 >> bit) & 1);
  }
  pin(false, true); pin(true, true);
  assert(bus.read(0x600d) == 0x10);
  stop();
  bus.write(0x600a, 0);
  assert(devices.irqAcknowledgements == 2);
}
