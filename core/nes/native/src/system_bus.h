#pragma once

#include "cartridge.h"
#include "controller.h"
#include "cpu.h"

#include <array>
#include <cstdint>

namespace nes {

class CpuDevices {
public:
  virtual ~CpuDevices() = default;
  virtual std::uint8_t readPpu(std::uint8_t reg) = 0;
  virtual void writePpu(std::uint8_t reg, std::uint8_t value) = 0;
  virtual std::uint8_t readApuStatus() = 0;
  virtual void writeApu(std::uint8_t reg, std::uint8_t value) = 0;
  virtual void startOamDma(std::uint8_t page) = 0;
  virtual void batteryDirty() = 0;
  virtual void acknowledgeMapperIrq() = 0;
};

class SystemBus : public CpuBus {
public:
  SystemBus(Cartridge& cartridge, Controller& player1, Controller& player2,
            CpuDevices& devices)
      : cartridge_(cartridge), player1_(player1), player2_(player2), devices_(devices) {}
  std::uint8_t read(std::uint16_t address) override;
  void write(std::uint16_t address, std::uint8_t value) override;
  std::array<std::uint8_t, 256> readPage(std::uint8_t page);
  void copyRam(std::uint8_t* destination) const;
  void replaceRam(const std::uint8_t* source);
  void setCheats(const std::uint8_t* packed, std::size_t size);

private:
  Cartridge& cartridge_;
  Controller& player1_;
  Controller& player2_;
  CpuDevices& devices_;
  struct PrgCheat {
    std::uint16_t address = 0;
    std::uint8_t value = 0;
    std::uint8_t compare = 0;
    bool hasCompare = false;
  };

  std::array<std::uint8_t, 2048> ram_{};
  std::array<PrgCheat, 8> cheats_{};
  std::uint8_t cheatCount_ = 0;
  std::uint8_t openBus_ = 0;
};

} // namespace nes
