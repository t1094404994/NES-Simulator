#pragma once

#include "cartridge.h"

#include <array>
#include <cstdint>

namespace nes {

struct Sprite {
  std::uint8_t x;
  std::uint8_t y;
  std::uint16_t patternAddress;
  std::uint8_t palette;
  bool behindBackground;
  bool flipX;
  bool flipY;
};

class OamRam {
public:
  void reset();
  void copyBytes(std::uint8_t* destination) const;
  void replaceBytes(const std::uint8_t* source);
  std::uint8_t read(std::uint8_t address) const;
  void write(std::uint8_t address, std::uint8_t value);
  Sprite sprite(std::uint8_t index, bool tall) const;

private:
  std::array<std::uint8_t, 256> bytes_{};
};

class PpuBus {
public:
  explicit PpuBus(Cartridge& cartridge) : cartridge_(cartridge) {}
  void reset();
  void copyNametables(std::uint8_t* destination) const;
  void replaceNametables(const std::uint8_t* source);
  void copyPalette(std::uint8_t* destination) const;
  void replacePalette(const std::uint8_t* source);
  void bump() { ++epoch_; }
  std::uint64_t epoch() const { return epoch_ + cartridge_.mapperEpoch(); }
  bool clockMapperIrq() { return cartridge_.clockMapperIrq(); }
  std::uint8_t read(std::uint16_t address) const;
  void write(std::uint16_t address, std::uint8_t value);

private:
  Cartridge& cartridge_;
  std::array<std::array<std::uint8_t, 1024>, 4> nametables_{};
  std::array<std::uint8_t, 32> palette_{};
  std::uint64_t epoch_ = 0;
};

} // namespace nes
