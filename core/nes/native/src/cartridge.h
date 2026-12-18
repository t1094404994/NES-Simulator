#pragma once

#include "../include/nes.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace nes {

class Cartridge {
public:
  nes_status load(const std::uint8_t* data, std::size_t size);
  std::uint8_t readPrg(std::uint16_t address) const;
  void writePrg(std::uint16_t address, std::uint8_t value);
  void writeExpansion(std::uint16_t address, std::uint8_t value);
  bool clockMapperIrq();
  bool clockMapperCpu();
  bool takeIrqAcknowledgement();
  bool takeBatteryChange();
  std::uint8_t readRam(std::uint16_t address) const;
  std::uint8_t readRamForDma(std::uint16_t address) const;
  void writeRam(std::uint16_t address, std::uint8_t value);
  std::uint8_t readChr(std::uint16_t address);
  void writeChr(std::uint16_t address, std::uint8_t value);
  nes_status saveSize(std::size_t* size) const;
  nes_status exportSave(std::uint8_t* data, std::size_t capacity) const;
  nes_status importSave(const std::uint8_t* data, std::size_t size);
  void exportMachine(std::vector<std::uint8_t>& prg, std::vector<std::uint8_t>& chr,
                     std::vector<std::uint8_t>& extra, std::vector<std::uint8_t>& eeprom,
                     std::vector<std::uint8_t>& regs) const;
  void importMachine(const std::uint8_t* prg, std::size_t prgSize, const std::uint8_t* chr, std::size_t chrSize,
                     const std::uint8_t* extra, std::size_t extraSize, const std::uint8_t* eeprom, std::size_t eepromSize,
                     const std::uint8_t* regs, std::size_t regsSize);
  bool hasBattery() const { return battery_; }
  std::uint8_t mapperNumber() const { return mapper_; }
  bool isMmc3() const { return mapper_ == 4 || mapper_ == 74 || mapper_ == 118; }
  bool hasRam() const { return mapper_ == 0 || mapper_ == 1 || mapper_ == 69 || isMmc3(); }
  bool routes6000() const {
    return hasRam() || mapper_ == 16 || mapper_ == 87 || mapper_ == 140 || (mapper_ == 34 && !chrRam_);
  }
  std::uint8_t mirroring() const { return mirroring_; }
  unsigned nametableIndex(std::uint16_t address) const;
  std::uint64_t mapperEpoch() const { return mapperEpoch_; }

private:
  nes_status batteryStatus() const;
  std::size_t chrOffset(std::uint16_t address) const;
  void updateMmc3Mappings();
  int mmc3ExtraChrOffset(std::uint16_t address) const;
  void writeMapper16(std::uint8_t reg, std::uint8_t value);
  void writeEepromPins(std::uint8_t value);
  std::vector<std::uint8_t> prg_;
  std::vector<std::uint8_t> chr_;
  std::array<std::uint8_t, 8192> ram_{};
  std::size_t prgSize_ = 0;
  bool chrRam_ = false;
  bool battery_ = false;
  std::uint8_t mirroring_ = 0;
  std::uint8_t mapper_ = 0;
  std::uint8_t control_ = 0x1c;
  std::uint8_t shift_ = 0;
  std::uint8_t writeCount_ = 0;
  std::uint8_t chrLo_ = 0;
  std::uint8_t chrHi_ = 0;
  std::uint8_t chrBank_ = 0;
  std::uint8_t prgLo_ = 0;
  std::uint8_t prgHi_ = 0;
  std::uint8_t prgBank_ = 0;
  std::array<std::uint8_t, 3> prg8_{};
  std::array<std::uint8_t, 6> chr1_{};
  std::array<std::uint8_t, 2> chrHigh_{};
  std::array<std::uint8_t, 4> latchBanks_{};
  std::array<std::uint8_t, 2> latches_{};
  std::array<std::uint8_t, 8> mmc3Banks_{};
  std::array<std::size_t, 4> mmc3PrgOffsets_{};
  std::array<std::size_t, 8> mmc3ChrOffsets_{};
  std::array<std::uint8_t, 2048> extraChr_{};
  std::array<std::uint8_t, 8> mapperChr_{};
  std::array<std::uint8_t, 256> eeprom_{};
  enum class EepromPhase { idle, recv, ack, send, masterAck };
  enum class EepromStep { device, word, data };
  EepromPhase eepromPhase_ = EepromPhase::idle;
  EepromStep eepromStep_ = EepromStep::device;
  std::uint8_t eepromAddress_ = 0;
  std::uint8_t eepromShift_ = 0;
  std::uint8_t eepromBits_ = 0;
  bool eepromScl_ = true;
  bool eepromSda_ = true;
  bool eepromOut_ = true;
  bool eepromReadNext_ = false;
  bool eepromAckClocked_ = false;
  std::uint8_t mmc3Select_ = 0;
  std::uint8_t mmc3Outer_ = 0;
  std::uint8_t irqLatch_ = 0;
  std::uint8_t irqCounter_ = 0;
  std::uint16_t cycleCounter_ = 0;
  std::uint8_t cpuPrescaler_ = 0;
  std::uint8_t mapperCommand_ = 0;
  std::uint8_t prg6000_ = 0;
  bool mmc3PrgMode_ = false;
  bool mmc3ChrMode_ = false;
  bool mmc3OuterEnabled_ = false;
  bool ramEnabled_ = true;
  bool ramWriteProtected_ = false;
  bool irqReload_ = false;
  bool irqEnabled_ = false;
  bool irqCountEnabled_ = false;
  bool irqEnableAfter_ = false;
  bool irqCycleMode_ = false;
  bool ramSelected_ = false;
  bool mapperIrqAck_ = false;
  bool mapperBatteryChanged_ = false;
  std::uint64_t mapperEpoch_ = 0;
};

} // namespace nes
