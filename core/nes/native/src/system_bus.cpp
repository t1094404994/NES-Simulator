#include "system_bus.h"

#include <algorithm>

namespace nes {

std::uint8_t SystemBus::read(std::uint16_t address) {
  auto value = openBus_;
  if (address < 0x2000) {
    value = ram_[address & 0x7ff];
  } else if (address < 0x4000) {
    const auto reg = static_cast<std::uint8_t>(address & 7);
    if (reg == 2 || reg == 4 || reg == 7) value = devices_.readPpu(reg);
  } else if (address == 0x4015) {
    value = devices_.readApuStatus();
  } else if (address == 0x4016) {
    value = player1_.read();
  } else if (address == 0x4017) {
    value = player2_.read();
  } else if (address >= 0x6000 && address < 0x8000) {
    if (cartridge_.routes6000()) value = cartridge_.readRam(address);
  } else if (address >= 0x8000) {
    value = cartridge_.readPrg(address);
  }
  openBus_ = value;
  return value;
}

void SystemBus::write(std::uint16_t address, std::uint8_t value) {
  openBus_ = value;
  if (address < 0x2000) {
    ram_[address & 0x7ff] = value;
  } else if (address < 0x4000) {
    const auto reg = static_cast<std::uint8_t>(address & 7);
    if (reg != 2) devices_.writePpu(reg, value);
  } else if (address == 0x4014) {
    devices_.startOamDma(value);
  } else if (address == 0x4016) {
    player1_.setStrobe(value);
    player2_.setStrobe(value);
  } else if (address < 0x4018) {
    devices_.writeApu(static_cast<std::uint8_t>(address - 0x4000), value);
  } else if (address < 0x6000) {
    cartridge_.writeExpansion(address, value);
  } else if (address >= 0x6000 && address < 0x8000) {
    if (cartridge_.routes6000()) {
      const auto before = cartridge_.readRam(address);
      cartridge_.writeRam(address, value);
      if ((cartridge_.hasRam() && cartridge_.hasBattery() && before != cartridge_.readRam(address)) ||
          cartridge_.takeBatteryChange()) devices_.batteryDirty();
      if (cartridge_.takeIrqAcknowledgement()) devices_.acknowledgeMapperIrq();
    }
  } else if (address >= 0x8000) {
    cartridge_.writePrg(address, value);
    if (cartridge_.takeBatteryChange()) devices_.batteryDirty();
    if (cartridge_.takeIrqAcknowledgement()) devices_.acknowledgeMapperIrq();
  }
}

std::array<std::uint8_t, 256> SystemBus::readPage(std::uint8_t page) {
  std::array<std::uint8_t, 256> result{};
  const auto base = static_cast<std::uint16_t>(page << 8);
  for (unsigned i = 0; i < result.size(); ++i) {
    const auto address = static_cast<std::uint16_t>(base + i);
    if (address < 0x2000) result[i] = ram_[address & 0x7ff];
    else if (address >= 0x6000 && address < 0x8000 && cartridge_.hasRam()) result[i] = cartridge_.readRamForDma(address);
    else result[i] = read(address);
  }
  return result;
}

void SystemBus::copyRam(std::uint8_t* destination) const {
  std::copy(ram_.begin(), ram_.end(), destination);
}

void SystemBus::replaceRam(const std::uint8_t* source) {
  std::copy_n(source, ram_.size(), ram_.begin());
}

} // namespace nes
