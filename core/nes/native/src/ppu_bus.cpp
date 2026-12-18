#include "ppu_bus.h"

#include <algorithm>
#include <stdexcept>

namespace nes {

void OamRam::reset() { bytes_.fill(0); }
void OamRam::copyBytes(std::uint8_t* destination) const { std::copy(bytes_.begin(), bytes_.end(), destination); }
void OamRam::replaceBytes(const std::uint8_t* source) { std::copy_n(source, bytes_.size(), bytes_.begin()); }
std::uint8_t OamRam::read(std::uint8_t address) const { return bytes_[address]; }
void OamRam::write(std::uint8_t address, std::uint8_t value) { bytes_[address] = value; }

Sprite OamRam::sprite(std::uint8_t index, bool tall) const {
  if (index >= 64) throw std::out_of_range("invalid OAM sprite index");
  const auto offset = static_cast<unsigned>(index) * 4;
  const auto tile = bytes_[offset + 1];
  const auto attr = bytes_[offset + 2];
  const auto pattern = tall ? ((tile & 1) * 0x1000 + (tile & 0xfe) * 16) : tile * 16;
  return {
    bytes_[offset + 3], bytes_[offset], static_cast<std::uint16_t>(pattern),
    static_cast<std::uint8_t>(attr & 3), (attr & 0x20) != 0,
    (attr & 0x40) != 0, (attr & 0x80) != 0
  };
}

void PpuBus::reset() {
  for (auto& table : nametables_) table.fill(0);
  palette_.fill(0);
  bump();
}

void PpuBus::copyNametables(std::uint8_t* destination) const {
  for (std::size_t i = 0; i < nametables_.size(); ++i) {
    std::copy(nametables_[i].begin(), nametables_[i].end(), destination + i * 1024);
  }
}

void PpuBus::replaceNametables(const std::uint8_t* source) {
  for (std::size_t i = 0; i < nametables_.size(); ++i) {
    std::copy_n(source + i * 1024, nametables_[i].size(), nametables_[i].begin());
  }
  bump();
}

void PpuBus::copyPalette(std::uint8_t* destination) const {
  std::copy(palette_.begin(), palette_.end(), destination);
}

void PpuBus::replacePalette(const std::uint8_t* source) {
  std::copy_n(source, palette_.size(), palette_.begin());
  bump();
}

std::uint8_t PpuBus::read(std::uint16_t address) const {
  if (address < 0x2000) return cartridge_.readChr(address);
  if (address < 0x3f00) return nametables_[cartridge_.nametableIndex(address)][address & 0x3ff];
  // Match the existing TypeScript bus: palette mirroring is applied on writes only.
  if (address < 0x4000) return palette_[address & 0x1f];
  return 0;
}

void PpuBus::write(std::uint16_t address, std::uint8_t value) {
  if (address < 0x2000) {
    cartridge_.writeChr(address, value);
  } else if (address < 0x3f00) {
    nametables_[cartridge_.nametableIndex(address)][address & 0x3ff] = value;
  } else if (address < 0x4000) {
    auto index = static_cast<std::uint8_t>(address & 0x1f);
    if (index == 0x10 || index == 0x14 || index == 0x18 || index == 0x1c) index -= 0x10;
    palette_[index] = value;
  } else {
    return;
  }
  bump();
}

} // namespace nes
