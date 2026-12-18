#include "cartridge.h"

#include <algorithm>
#include <stdexcept>

namespace nes {

nes_status Cartridge::load(const std::uint8_t* data, std::size_t size) {
  if (data == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  if (size < 16 || data[0] != 'N' || data[1] != 'E' ||
      data[2] != 'S' || data[3] != 0x1a) {
    return NES_INVALID_ROM;
  }
  const std::uint8_t flags6 = data[6];
  const std::uint8_t flags7 = data[7];
  const auto mapper = static_cast<std::uint8_t>((flags6 >> 4) | (flags7 & 0xf0));
  const bool supported = mapper == 0 || mapper == 1 || mapper == 2 || mapper == 3 || mapper == 4 ||
      mapper == 7 || mapper == 9 || mapper == 11 || mapper == 16 || mapper == 23 || mapper == 25 ||
      mapper == 33 || mapper == 34 || mapper == 66 || mapper == 69 ||
      mapper == 71 || mapper == 74 || mapper == 75 || mapper == 87 || mapper == 118 || mapper == 140;
  if ((flags7 & 0x0c) == 0x08 ||
      !supported ||
      (mapper == 0 && (data[4] > 2 || data[5] > 1))) {
    return NES_UNSUPPORTED_ROM;
  }
  if (data[4] == 0) {
    return NES_INVALID_ROM;
  }
  if (data[4] < 2 && (mapper == 7 || mapper == 11 || mapper == 34 ||
                      mapper == 66 || mapper == 140)) {
    return NES_UNSUPPORTED_ROM;
  }
  const std::size_t trainerSize = (flags6 & 0x04) ? 512 : 0;
  const std::size_t prgSize = static_cast<std::size_t>(data[4]) * 16384;
  const std::size_t chrSize = static_cast<std::size_t>(data[5]) * 8192;
  const std::size_t prgOffset = 16 + trainerSize;
  const std::size_t chrOffset = prgOffset + prgSize;
  if (size < chrOffset + chrSize) {
    return NES_INVALID_ROM;
  }

  std::vector<std::uint8_t> prg(data + prgOffset, data + chrOffset);
  const bool chrRam = chrSize == 0 || mapper == 7 || mapper == 71;
  std::vector<std::uint8_t> chr(chrRam ? 8192 : chrSize, 0);
  if (!chrRam) std::copy_n(data + chrOffset, chrSize, chr.begin());
  prg_.swap(prg);
  chr_.swap(chr);
  ram_.fill(0);
  if (trainerSize) {
    std::copy_n(data + 16, trainerSize, ram_.begin() + 0x1000);
  }
  prgSize_ = prgSize;
  chrRam_ = chrRam;
  battery_ = (flags6 & 0x02) != 0 &&
      (mapper == 0 || mapper == 1 || mapper == 4 || mapper == 16 || mapper == 69 ||
       mapper == 74 || mapper == 118);
  mirroring_ = (flags6 & 0x08) ? 8 : (flags6 & 0x01);
  mapper_ = mapper;
  control_ = 0x1c;
  shift_ = writeCount_ = chrLo_ = chrHi_ = chrBank_ = prgLo_ = prgBank_ = 0;
  prgHi_ = static_cast<std::uint8_t>(data[4] - 1);
  prg8_.fill(0);
  chr1_ = {{0, 2, 4, 5, 6, 7}};
  chrHigh_.fill(0);
  latchBanks_.fill(0);
  latches_.fill(0);
  mmc3Banks_ = {{0, 2, 4, 5, 6, 7, 0, 1}};
  extraChr_.fill(0);
  mapperChr_.fill(0);
  eeprom_.fill(0);
  eepromPhase_ = EepromPhase::idle;
  eepromStep_ = EepromStep::device;
  eepromAddress_ = eepromShift_ = eepromBits_ = 0;
  eepromScl_ = eepromSda_ = eepromOut_ = true;
  eepromReadNext_ = eepromAckClocked_ = false;
  mmc3Select_ = mmc3Outer_ = irqLatch_ = irqCounter_ = 0;
  cycleCounter_ = cpuPrescaler_ = mapperCommand_ = prg6000_ = 0;
  if (mapper == 69) { prg8_[1] = 1; prg8_[2] = 2; }
  mmc3PrgMode_ = mmc3ChrMode_ = mmc3OuterEnabled_ = false;
  ramEnabled_ = true;
  ramWriteProtected_ = irqReload_ = irqEnabled_ = false;
  irqCountEnabled_ = irqEnableAfter_ = irqCycleMode_ = ramSelected_ = false;
  mapperIrqAck_ = mapperBatteryChanged_ = false;
  mapperEpoch_ = 0;
  if (isMmc3()) updateMmc3Mappings();
  return NES_OK;
}

void Cartridge::updateMmc3Mappings() {
  const auto count = prgSize_ / 8192;
  const auto last = mmc3OuterEnabled_ ? static_cast<std::size_t>(mmc3Outer_ | 0x3f) : count - 1;
  const std::array<std::size_t, 4> banks{{
      mmc3PrgMode_ ? last - 1 : mmc3Banks_[6],
      mmc3Banks_[7],
      mmc3PrgMode_ ? mmc3Banks_[6] : last - 1,
      last,
  }};
  for (std::size_t i = 0; i < banks.size(); ++i) {
    const auto bank = mmc3OuterEnabled_ ? mmc3Outer_ | (banks[i] & 0x3f) : banks[i];
    mmc3PrgOffsets_[i] = (bank % count) * 8192;
  }
  for (std::size_t slot = 0; slot < mmc3ChrOffsets_.size(); ++slot) {
    const auto logical = mmc3ChrMode_ ? (slot + 4) % 8 : slot;
    const auto bank = logical < 4 ? mmc3Banks_[logical / 2] + (logical & 1) : mmc3Banks_[logical - 2];
    mmc3ChrOffsets_[slot] = (bank % (chr_.size() / 1024)) * 1024;
  }
}

std::uint8_t Cartridge::readPrg(std::uint16_t address) const {
  if (address < 0x8000 || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge PRG address");
  }
  std::size_t offset;
  if (mapper_ == 0 || mapper_ == 3 || mapper_ == 87) {
    offset = address & (prgSize_ == 16384 ? 0x3fff : 0x7fff);
  } else if (mapper_ == 16) {
    const auto bank = address < 0xc000 ? prgBank_ % (prgSize_ / 16384) : prgSize_ / 16384 - 1;
    offset = bank * 16384 + (address & 0x3fff);
  } else if (mapper_ == 2 || mapper_ == 71 ||
             (mapper_ == 1 && ((control_ >> 2) & 3) >= 2)) {
    offset = static_cast<std::size_t>(address < 0xc000 ? prgLo_ : prgHi_) * 16384 + (address & 0x3fff);
  } else if (isMmc3()) {
    const auto slot = (address - 0x8000) / 8192;
    offset = mmc3PrgOffsets_[slot] + (address & 0x1fff);
  } else if (mapper_ == 9 || mapper_ == 23 || mapper_ == 25 || mapper_ == 33 || mapper_ == 69 || mapper_ == 75) {
    const auto slot = static_cast<std::size_t>((address - 0x8000) / 8192);
    const auto count = prgSize_ / 8192;
    const auto bank = mapper_ == 9
        ? (slot == 0 ? prgBank_ : count >= 4 - slot ? count - (4 - slot) : 0)
        : (mapper_ == 33 || mapper_ == 23 || mapper_ == 25)
            ? (slot < 2 ? prg8_[slot] : count - (4 - slot))
            : (slot < 3 ? prg8_[slot] : count - 1);
    offset = (bank % count) * 8192 + (address & 0x1fff);
  } else if (mapper_ != 1) {
    const auto count = std::max<std::size_t>(1, prgSize_ / 32768);
    offset = (prgBank_ % count) * 32768 + (address & 0x7fff);
  } else {
    offset = static_cast<std::size_t>(prgBank_) * 32768 + (address & 0x7fff);
  }
  if (offset >= prg_.size()) throw std::out_of_range("invalid cartridge PRG bank");
  return prg_[offset];
}

void Cartridge::writePrg(std::uint16_t address, std::uint8_t value) {
  if (address < 0x8000 || prgSize_ == 0) throw std::out_of_range("invalid cartridge PRG address");
  ++mapperEpoch_;
  switch (mapper_) {
  case 0: case 87: case 140: return;
  case 4: case 74: case 118:
    if (address < 0xa000) {
      if (!(address & 1)) {
        mmc3Select_ = value & 7;
        mmc3PrgMode_ = (value & 0x40) != 0;
        mmc3ChrMode_ = (value & 0x80) != 0;
      } else {
        mmc3Banks_[mmc3Select_] = mmc3Select_ < 2 ? value & 0xfe : value;
      }
      updateMmc3Mappings();
    } else if (address < 0xc000) {
      if (!(address & 1)) {
        if (mapper_ != 118) mirroring_ = value & 1 ? 0 : 1;
      } else {
        ramEnabled_ = (value & 0x80) != 0;
        ramWriteProtected_ = (value & 0x40) != 0;
      }
    } else if (address < 0xe000) {
      if (!(address & 1)) irqLatch_ = value;
      else irqReload_ = true;
    } else if (!(address & 1)) {
      irqEnabled_ = false;
      mapperIrqAck_ = true;
    } else {
      irqEnabled_ = true;
    }
    return;
  case 16:
    writeMapper16(address & 15, value);
    return;
  case 23: case 25: {
    const auto lo = mapper_ == 23 ? ((address >> 1) & 1) | ((address & 1) << 1) : address & 3;
    const auto hi = address & 0xf000;
    if (hi == 0x8000) prg8_[0] = value & 0x1f;
    else if (hi == 0xa000) prg8_[1] = value & 0x1f;
    else if (hi == 0x9000) {
      constexpr std::array<std::uint8_t, 4> mirrors{{1, 0, 9, 10}};
      mirroring_ = mirrors[value & 3];
    } else if (hi >= 0xb000 && hi <= 0xe000) {
      const auto index = ((hi - 0xb000) >> 11) + (lo >> 1);
      if (!(lo & 1)) mapperChr_[index] = (mapperChr_[index] & 0xf0) | (value & 15);
      else mapperChr_[index] = (mapperChr_[index] & 15) | ((value & 15) << 4);
    } else if (hi == 0xf000) {
      if (lo == 0) irqLatch_ = (irqLatch_ & 0xf0) | (value & 15);
      else if (lo == 1) irqLatch_ = (irqLatch_ & 15) | ((value & 15) << 4);
      else if (lo == 2) {
        irqCycleMode_ = (value & 4) != 0;
        irqEnabled_ = (value & 2) != 0;
        irqEnableAfter_ = (value & 1) != 0;
        if (irqEnabled_) { irqCounter_ = irqLatch_; cpuPrescaler_ = 0; }
        mapperIrqAck_ = true;
      } else {
        irqEnabled_ = irqEnableAfter_;
        mapperIrqAck_ = true;
      }
    }
    return;
  }
  case 69:
    if (address < 0xa000) mapperCommand_ = value & 15;
    else if (address < 0xc000) {
      if (mapperCommand_ < 8) mapperChr_[mapperCommand_] = value;
      else if (mapperCommand_ == 8) {
        ramSelected_ = (value & 0x40) != 0;
        ramWriteProtected_ = (value & 0x80) != 0;
        prg6000_ = value & 0x3f;
      } else if (mapperCommand_ <= 11) prg8_[mapperCommand_ - 9] = value & 0x3f;
      else if (mapperCommand_ == 12) {
        constexpr std::array<std::uint8_t, 4> mirrors{{1, 0, 9, 10}};
        mirroring_ = mirrors[value & 3];
      } else if (mapperCommand_ == 13) {
        irqCountEnabled_ = (value & 0x80) != 0;
        irqEnabled_ = (value & 1) != 0;
        mapperIrqAck_ = true;
      } else {
        if (mapperCommand_ == 14) cycleCounter_ = (cycleCounter_ & 0xff00) | value;
        else cycleCounter_ = (cycleCounter_ & 0xff) | (value << 8);
        mapperIrqAck_ = true;
      }
    }
    return;
  case 2:
    prgLo_ = value & static_cast<std::uint8_t>(prgSize_ / 16384 - 1);
    return;
  case 3:
    chrBank_ = value & static_cast<std::uint8_t>(chr_.size() / 8192 - 1);
    return;
  case 7:
    prgBank_ = value & static_cast<std::uint8_t>(std::max<std::size_t>(1, prgSize_ / 32768) - 1);
    mirroring_ = value & 0x10 ? 10 : 9;
    return;
  case 9:
    switch (address & 0xf000) {
    case 0xa000: prgBank_ = value & 0x1f; break;
    case 0xb000: case 0xc000: case 0xd000: case 0xe000:
      latchBanks_[(address >> 12) - 0xb] = value & 0x1f;
      break;
    case 0xf000: mirroring_ = value & 1 ? 0 : 1; break;
    }
    return;
  case 11:
    prgBank_ = (value >> 4) & 0x0f;
    chrBank_ = value & 0x0f;
    return;
  case 33:
    switch (address & 0xa003) {
    case 0x8000: prg8_[0] = value & 0x3f; mirroring_ = value & 0x40 ? 0 : 1; break;
    case 0x8001: prg8_[1] = value & 0x3f; break;
    case 0x8002: chr1_[0] = (value & 0x3f) << 1; break;
    case 0x8003: chr1_[1] = (value & 0x3f) << 1; break;
    case 0xa000: case 0xa001: case 0xa002: case 0xa003:
      chr1_[2 + (address & 3)] = value;
      break;
    }
    return;
  case 34:
    if (chrRam_) prgBank_ = value;
    return;
  case 66:
    prgBank_ = (value >> 4) & 3;
    chrBank_ = value & 3;
    return;
  case 71:
    if (address >= 0x9000 && address < 0xa000) mirroring_ = value & 0x10 ? 10 : 9;
    else if (address >= 0xc000) prgLo_ = value & static_cast<std::uint8_t>(prgSize_ / 16384 - 1);
    return;
  case 75:
    switch (address & 0xf000) {
    case 0x8000: prg8_[0] = value & 15; break;
    case 0xa000: prg8_[1] = value & 15; break;
    case 0xc000: prg8_[2] = value & 15; break;
    case 0x9000:
      mirroring_ = value & 1 ? 0 : 1;
      chrHigh_[0] = (value >> 1) & 1;
      chrHigh_[1] = (value >> 2) & 1;
      break;
    case 0xe000: chrLo_ = value & 15; break;
    case 0xf000: chrHi_ = value & 15; break;
    }
    return;
  default: break;
  }
  if (value & 0x80) {
    shift_ = writeCount_ = 0;
    control_ = static_cast<std::uint8_t>((control_ & 0x13) | 0x0c);
    return;
  }
  shift_ = static_cast<std::uint8_t>((shift_ >> 1) | ((value & 1) << 4));
  if (++writeCount_ != 5) return;
  if (address < 0xa000) {
    control_ = shift_ & 0x1f;
    constexpr std::array<std::uint8_t, 4> mirrors{{9, 10, 1, 0}};
    mirroring_ = mirrors[control_ & 3];
  } else if (address < 0xc000) {
    if (control_ & 0x10) chrLo_ = shift_ & 0x1f;
    else chrBank_ = shift_ & 0x1f;
  } else if (address < 0xe000) {
    if (control_ & 0x10) chrHi_ = shift_ & 0x1f;
  } else {
    const auto mode = (control_ >> 2) & 3;
    if (mode < 2) {
      prgBank_ = static_cast<std::uint8_t>((shift_ & 0x0e) >> 1);
    } else if (mode == 2) {
      prgLo_ = 0;
      prgHi_ = shift_ & 0x0f;
    } else {
      prgLo_ = shift_ & 0x0f;
      prgHi_ = static_cast<std::uint8_t>(prgSize_ / 16384 - 1);
    }
  }
  shift_ = writeCount_ = 0;
}

void Cartridge::writeExpansion(std::uint16_t address, std::uint8_t value) {
  if (isMmc3() && (address & 0xf000) == 0x5000) {
    mmc3OuterEnabled_ = true;
    mmc3Outer_ = value & 4 ? 0x40 : 0;
    updateMmc3Mappings();
  }
}

void Cartridge::writeEepromPins(std::uint8_t value) {
  const bool scl = (value & 0x20) != 0;
  const bool sda = (value & 0x40) != 0;
  if (eepromScl_ && scl && eepromSda_ != sda) {
    if (!sda) {
      eepromPhase_ = EepromPhase::recv;
      eepromStep_ = EepromStep::device;
      eepromBits_ = eepromShift_ = 0;
      eepromReadNext_ = eepromAckClocked_ = false;
    } else {
      eepromPhase_ = EepromPhase::idle;
    }
    eepromOut_ = true;
  } else if (!eepromScl_ && scl && eepromPhase_ == EepromPhase::recv) {
    eepromShift_ = static_cast<std::uint8_t>((eepromShift_ << 1) | sda);
    if (++eepromBits_ == 8) {
      bool ack = true;
      if (eepromStep_ == EepromStep::device) {
        ack = (eepromShift_ & 0xfe) == 0xa0;
        eepromReadNext_ = ack && (eepromShift_ & 1);
        if (ack) eepromStep_ = EepromStep::word;
      } else if (eepromStep_ == EepromStep::word) {
        eepromAddress_ = eepromShift_;
        eepromStep_ = EepromStep::data;
      } else {
        if (eeprom_[eepromAddress_] != eepromShift_) mapperBatteryChanged_ = true;
        eeprom_[eepromAddress_++] = eepromShift_;
      }
      eepromBits_ = eepromShift_ = 0;
      eepromPhase_ = ack ? EepromPhase::ack : EepromPhase::idle;
      eepromOut_ = true;
      eepromAckClocked_ = false;
    }
  } else if (!eepromScl_ && scl && eepromPhase_ == EepromPhase::ack) {
    eepromAckClocked_ = true;
  } else if (eepromScl_ && !scl && eepromPhase_ == EepromPhase::ack && !eepromAckClocked_) {
    eepromOut_ = false;
  } else if (eepromScl_ && !scl && eepromPhase_ == EepromPhase::ack && eepromAckClocked_) {
    eepromPhase_ = eepromReadNext_ ? EepromPhase::send : EepromPhase::recv;
    eepromOut_ = eepromReadNext_ ? (eeprom_[eepromAddress_] & 0x80) != 0 : true;
    eepromReadNext_ = eepromAckClocked_ = false;
  } else if (!eepromScl_ && scl && eepromPhase_ == EepromPhase::send) {
    ++eepromBits_;
  } else if (eepromScl_ && !scl && eepromPhase_ == EepromPhase::send) {
    if (eepromBits_ == 8) {
      ++eepromAddress_;
      eepromBits_ = 0;
      eepromPhase_ = EepromPhase::masterAck;
      eepromOut_ = true;
      eepromAckClocked_ = false;
    } else {
      eepromOut_ = (eeprom_[eepromAddress_] & (0x80 >> eepromBits_)) != 0;
    }
  } else if (!eepromScl_ && scl && eepromPhase_ == EepromPhase::masterAck) {
    eepromReadNext_ = !sda;
    eepromAckClocked_ = true;
  } else if (eepromScl_ && !scl && eepromPhase_ == EepromPhase::masterAck && eepromAckClocked_) {
    eepromPhase_ = eepromReadNext_ ? EepromPhase::send : EepromPhase::idle;
    eepromOut_ = eepromReadNext_ ? (eeprom_[eepromAddress_] & 0x80) != 0 : true;
    eepromReadNext_ = eepromAckClocked_ = false;
  }
  eepromScl_ = scl;
  eepromSda_ = sda;
}

void Cartridge::writeMapper16(std::uint8_t reg, std::uint8_t value) {
  if (reg < 8) mapperChr_[reg] = value;
  else if (reg == 8) prgBank_ = value;
  else if (reg == 9) {
    constexpr std::array<std::uint8_t, 4> mirrors{{1, 0, 9, 10}};
    mirroring_ = mirrors[value & 3];
  } else if (reg == 10) {
    irqEnabled_ = (value & 1) != 0;
    mapperIrqAck_ = true;
  } else if (reg == 11) cycleCounter_ = (cycleCounter_ & 0xff00) | value;
  else if (reg == 12) cycleCounter_ = (cycleCounter_ & 0xff) | (value << 8);
  else if (reg == 13) writeEepromPins(value);
}

bool Cartridge::takeIrqAcknowledgement() {
  const bool result = mapperIrqAck_;
  mapperIrqAck_ = false;
  return result;
}

bool Cartridge::takeBatteryChange() {
  const bool result = mapperBatteryChanged_;
  mapperBatteryChanged_ = false;
  return result && battery_;
}

bool Cartridge::clockMapperCpu() {
  if (mapper_ == 16 && irqEnabled_) {
    if (cycleCounter_ != 0) --cycleCounter_;
    if (cycleCounter_ == 0) { irqEnabled_ = false; return true; }
  } else if ((mapper_ == 23 || mapper_ == 25) && irqEnabled_) {
    if (!irqCycleMode_ && ++cpuPrescaler_ < 114) return false;
    cpuPrescaler_ = 0;
    if (irqCounter_ == 0xff) { irqCounter_ = irqLatch_; return true; }
    ++irqCounter_;
  } else if (mapper_ == 69 && irqCountEnabled_) {
    if (cycleCounter_ == 0) { cycleCounter_ = 0xffff; return irqEnabled_; }
    --cycleCounter_;
  }
  return false;
}

bool Cartridge::clockMapperIrq() {
  if (!isMmc3()) return false;
  if (irqCounter_ == 0 || irqReload_) irqCounter_ = irqLatch_;
  else --irqCounter_;
  irqReload_ = false;
  return irqCounter_ == 0 && irqEnabled_;
}

unsigned Cartridge::nametableIndex(std::uint16_t address) const {
  if (mapper_ == 118) {
    const auto slot = (address >> 10) & 3;
    const auto reg = mmc3ChrMode_ ? 2 + slot : slot < 2 ? 0 : 1;
    return (mmc3Banks_[reg] & 0x80) ? 1 : 0;
  }
  switch (mirroring_) {
  case 0: return (address & 0x800) ? 1 : 0;
  case 1: return (address & 0x400) ? 1 : 0;
  case 8: return (address >> 10) & 3;
  case 9: return 0;
  case 10: return 1;
  default: throw std::logic_error("invalid nametable mirroring");
  }
}

std::uint8_t Cartridge::readRam(std::uint16_t address) const {
  if (address < 0x6000 || address >= 0x8000 || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge RAM address");
  }
  if (mapper_ == 16) return (address & 15) == 13 && eepromOut_ ? 0x10 : 0;
  if (mapper_ == 69 && !ramSelected_) {
    return prg_[(prg6000_ % (prgSize_ / 8192)) * 8192 + (address & 0x1fff)];
  }
  return hasRam() && (!isMmc3() || ramEnabled_) ? ram_[address - 0x6000] : 0;
}

std::uint8_t Cartridge::readRamForDma(std::uint16_t address) const {
  if (address < 0x6000 || address >= 0x8000 || !hasRam() || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge RAM DMA address");
  }
  return ram_[address - 0x6000];
}

void Cartridge::writeRam(std::uint16_t address, std::uint8_t value) {
  if (address < 0x6000 || address >= 0x8000 || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge RAM address");
  }
  if (mapper_ == 16) {
    writeMapper16(address & 15, value);
    ++mapperEpoch_;
  } else if (hasRam()) {
    if ((!isMmc3() || (ramEnabled_ && !ramWriteProtected_)) &&
        (mapper_ != 69 || (ramSelected_ && !ramWriteProtected_))) ram_[address - 0x6000] = value;
  } else if (mapper_ == 87) {
    chrBank_ = ((value & 1) << 1) | ((value >> 1) & 1);
    ++mapperEpoch_;
  } else if (mapper_ == 140) {
    prgBank_ = (value >> 4) & 3;
    chrBank_ = value & 3;
    ++mapperEpoch_;
  } else if (mapper_ == 34 && !chrRam_) {
    if (address == 0x7ffd) prgBank_ = value;
    else if (address == 0x7ffe) chrLo_ = value;
    else if (address == 0x7fff) chrHi_ = value;
    ++mapperEpoch_;
  }
}

std::size_t Cartridge::chrOffset(std::uint16_t address) const {
  std::size_t offset = address;
  if (mapper_ == 16 || mapper_ == 23 || mapper_ == 25 || mapper_ == 69) {
    const auto bank = mapperChr_[address / 1024];
    offset = (bank % (chr_.size() / 1024)) * 1024 + (address & 0x3ff);
  } else if (isMmc3()) {
    offset = mmc3ChrOffsets_[address / 1024] + (address & 0x3ff);
  } else if (mapper_ == 1 && !chrRam_) {
    if (control_ & 0x10) offset = static_cast<std::size_t>(address < 0x1000 ? chrLo_ : chrHi_) * 4096 + (address & 0xfff);
    else offset = static_cast<std::size_t>(chrBank_) * 8192 + address;
  } else if (!chrRam_ && mapper_ == 34) {
    const auto bank = address < 0x1000 ? chrLo_ : chrHi_;
    offset = (bank % (chr_.size() / 4096)) * 4096 + (address & 0xfff);
  } else if (mapper_ == 33) {
    const auto slot = address / 1024;
    const auto bank = slot < 4 ? chr1_[slot / 2] + (slot & 1) : chr1_[slot - 2];
    offset = (bank % (chr_.size() / 1024)) * 1024 + (address & 0x3ff);
  } else if (mapper_ == 75 && !chrRam_) {
    const auto slot = address / 4096;
    const auto bank = (chrHigh_[slot] << 4) | (slot ? chrHi_ : chrLo_);
    offset = (bank % (chr_.size() / 4096)) * 4096 + (address & 0xfff);
  } else if (mapper_ == 9 && !chrRam_) {
    const auto slot = address / 4096;
    const auto bank = latchBanks_[slot * 2 + latches_[slot]];
    offset = (bank % (chr_.size() / 4096)) * 4096 + (address & 0xfff);
  } else if (!chrRam_ && (mapper_ == 3 || mapper_ == 11 || mapper_ == 66 ||
                          mapper_ == 87 || mapper_ == 140)) {
    offset = (chrBank_ % (chr_.size() / 8192)) * 8192 + address;
  }
  if (offset >= chr_.size()) throw std::out_of_range("invalid cartridge CHR bank");
  return offset;
}

int Cartridge::mmc3ExtraChrOffset(std::uint16_t address) const {
  if (mapper_ != 74) return -1;
  unsigned adjusted = address;
  if (mmc3ChrMode_) adjusted = (adjusted + 0x1000) & 0x1fff;
  if (adjusted >= 0x1000 || (mmc3Banks_[adjusted / 0x800] & 0xfe) != 8) return -1;
  return adjusted & 0x7ff;
}

std::uint8_t Cartridge::readChr(std::uint16_t address) {
  if (address >= 0x2000 || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge CHR address");
  }
  const auto extra = mmc3ExtraChrOffset(address);
  const auto value = extra >= 0 ? extraChr_[extra] : chr_[chrOffset(address)];
  if (mapper_ == 9) {
    if (address >= 0x0fd8 && address <= 0x0fdf) latches_[0] = 0;
    else if (address >= 0x0fe8 && address <= 0x0fef) latches_[0] = 1;
    else if (address >= 0x1fd8 && address <= 0x1fdf) latches_[1] = 0;
    else if (address >= 0x1fe8 && address <= 0x1fef) latches_[1] = 1;
  }
  return value;
}

void Cartridge::writeChr(std::uint16_t address, std::uint8_t value) {
  if (address >= 0x2000 || prgSize_ == 0) {
    throw std::out_of_range("invalid cartridge CHR address");
  }
  const auto extra = mmc3ExtraChrOffset(address);
  if (extra >= 0) {
    extraChr_[extra] = value;
  } else if (chrRam_) {
    chr_[chrOffset(address)] = value;
  }
}

nes_status Cartridge::batteryStatus() const {
  if (prgSize_ == 0) {
    return NES_NO_ROM;
  }
  return battery_ ? NES_OK : NES_NO_BATTERY;
}

nes_status Cartridge::saveSize(std::size_t* size) const {
  if (size == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  const auto status = batteryStatus();
  if (status != NES_OK) {
    return status;
  }
  *size = mapper_ == 16 ? eeprom_.size() : ram_.size();
  return NES_OK;
}

nes_status Cartridge::exportSave(std::uint8_t* data, std::size_t capacity) const {
  if (data == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  const auto status = batteryStatus();
  if (status != NES_OK) {
    return status;
  }
  const auto size = mapper_ == 16 ? eeprom_.size() : ram_.size();
  if (capacity < size) {
    return NES_BUFFER_TOO_SMALL;
  }
  if (mapper_ == 16) std::copy(eeprom_.begin(), eeprom_.end(), data);
  else std::copy(ram_.begin(), ram_.end(), data);
  return NES_OK;
}

nes_status Cartridge::importSave(const std::uint8_t* data, std::size_t size) {
  if (data == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  const auto status = batteryStatus();
  if (status != NES_OK) {
    return status;
  }
  if (size != (mapper_ == 16 ? eeprom_.size() : ram_.size())) {
    return NES_INVALID_SAVE_SIZE;
  }
  if (mapper_ == 16) std::copy_n(data, eeprom_.size(), eeprom_.begin());
  else std::copy_n(data, ram_.size(), ram_.begin());
  return NES_OK;
}

void Cartridge::exportMachine(std::vector<std::uint8_t>& prg, std::vector<std::uint8_t>& chr,
                              std::vector<std::uint8_t>& extra, std::vector<std::uint8_t>& eeprom,
                              std::vector<std::uint8_t>& regs) const {
  prg.assign(hasRam() ? ram_.begin() : ram_.end(), hasRam() ? ram_.end() : ram_.end());
  chr.assign(chrRam_ ? chr_.begin() : chr_.end(), chrRam_ ? chr_.end() : chr_.end());
  extra.assign(mapper_ == 74 ? extraChr_.begin() : extraChr_.end(), mapper_ == 74 ? extraChr_.end() : extraChr_.end());
  eeprom.assign(mapper_ == 16 ? eeprom_.begin() : eeprom_.end(), mapper_ == 16 ? eeprom_.end() : eeprom_.end());
  regs.clear();
  const auto push = [&](unsigned value) { regs.push_back(static_cast<std::uint8_t>(value)); };
  switch (mapper_) {
  case 0: break;
  case 1:
    push(control_); push(writeCount_); push(shift_); push(chrLo_); push(chrHi_);
    push(chrLo_); push(prgLo_); push(prgHi_); push(prgBank_); push(mirroring_);
    break;
  case 2: push(prgLo_); push(prgHi_); break;
  case 3: case 87: push(chrBank_); break;
  case 7: push(prgBank_); push(mirroring_); break;
  case 11: case 66: case 140: push(prgBank_); push(chrBank_); break;
  case 71: push(prgLo_); push(mirroring_); break;
  case 4: case 74: case 118:
    push(mmc3Select_); push(mmc3PrgMode_); push(mmc3ChrMode_); push(ramEnabled_); push(ramWriteProtected_);
    push(irqLatch_); push(irqCounter_); push(irqReload_); push(irqEnabled_); push(mmc3Outer_);
    push(mmc3OuterEnabled_); push(mirroring_); push(mapper_ == 118);
    for (auto bank : mmc3Banks_) push(bank);
    break;
  case 9:
    push(prgBank_);
    for (auto bank : latchBanks_) push(bank);
    for (auto latch : latches_) push(latch);
    push(mirroring_);
    break;
  case 34: push(!chrRam_); push(prgBank_); push(chrLo_); push(chrHi_); break;
  case 33:
    push(prg8_[0]); push(prg8_[1]);
    for (auto bank : chr1_) push(bank);
    push(mirroring_);
    break;
  case 75:
    push(prg8_[0]); push(prg8_[1]); push(prg8_[2]); push(chrLo_); push(chrHi_);
    push(chrHigh_[0]); push(chrHigh_[1]);
    break;
  case 16:
    push(prgBank_);
    for (auto bank : mapperChr_) push(bank);
    push(irqEnabled_); push(cycleCounter_); push(cycleCounter_ >> 8); push(mirroring_);
    break;
  case 23: case 25:
    push(prg8_[0]); push(prg8_[1]);
    for (auto bank : mapperChr_) push(bank);
    push(irqLatch_); push(irqCounter_); push(0);
    push((irqEnabled_ ? 1 : 0) | (irqEnableAfter_ ? 2 : 0) | (irqCycleMode_ ? 4 : 0));
    push(cpuPrescaler_); push(mirroring_);
    break;
  case 69:
    push(mapperCommand_);
    for (auto bank : mapperChr_) push(bank);
    push(prg6000_); push(prg8_[0]); push(prg8_[1]); push(prg8_[2]);
    push((ramSelected_ ? 1 : 0) | (ramWriteProtected_ ? 2 : 0) | (irqEnabled_ ? 4 : 0) | (irqCountEnabled_ ? 8 : 0));
    push(cycleCounter_); push(cycleCounter_ >> 8); push(mirroring_);
    break;
  default: break;
  }
}

void Cartridge::importMachine(const std::uint8_t* prg, std::size_t prgSize, const std::uint8_t* chr, std::size_t chrSize,
                              const std::uint8_t* extra, std::size_t extraSize, const std::uint8_t* eeprom, std::size_t eepromSize,
                              const std::uint8_t* regs, std::size_t regsSize) {
  if (prgSize && prgSize <= ram_.size()) std::copy_n(prg, prgSize, ram_.begin());
  if (chrRam_ && chrSize && chrSize <= chr_.size()) std::copy_n(chr, chrSize, chr_.begin());
  if (mapper_ == 74 && extraSize && extraSize <= extraChr_.size()) std::copy_n(extra, extraSize, extraChr_.begin());
  if (mapper_ == 16 && eepromSize && eepromSize <= eeprom_.size()) std::copy_n(eeprom, eepromSize, eeprom_.begin());
  const auto at = [&](std::size_t index) -> std::uint8_t {
    return index < regsSize ? regs[index] : 0;
  };
  switch (mapper_) {
  case 1:
    control_ = at(0); writeCount_ = at(1); shift_ = at(2); chrLo_ = at(3); chrHi_ = at(4);
    prgLo_ = at(6); prgHi_ = at(7); prgBank_ = at(8); mirroring_ = at(9);
    break;
  case 2: prgLo_ = at(0); prgHi_ = at(1); break;
  case 3: case 87: chrBank_ = at(0); break;
  case 7: prgBank_ = at(0); mirroring_ = at(1); break;
  case 11: case 66: case 140: prgBank_ = at(0); chrBank_ = at(1); break;
  case 71: prgLo_ = at(0); mirroring_ = at(1); break;
  case 4: case 74: case 118:
    mmc3Select_ = at(0); mmc3PrgMode_ = at(1) != 0; mmc3ChrMode_ = at(2) != 0;
    ramEnabled_ = at(3) != 0; ramWriteProtected_ = at(4) != 0;
    irqLatch_ = at(5); irqCounter_ = at(6); irqReload_ = at(7) != 0; irqEnabled_ = at(8) != 0;
    mmc3Outer_ = at(9); mmc3OuterEnabled_ = at(10) != 0; mirroring_ = at(11);
    for (std::size_t i = 0; i < mmc3Banks_.size(); ++i) mmc3Banks_[i] = at(13 + i);
    updateMmc3Mappings();
    break;
  case 9:
    prgBank_ = at(0);
    for (std::size_t i = 0; i < latchBanks_.size(); ++i) latchBanks_[i] = at(1 + i);
    latches_[0] = at(5); latches_[1] = at(6); mirroring_ = at(7);
    break;
  case 34: prgBank_ = at(1); chrLo_ = at(2); chrHi_ = at(3); break;
  case 33:
    prg8_[0] = at(0); prg8_[1] = at(1);
    for (std::size_t i = 0; i < chr1_.size(); ++i) chr1_[i] = at(2 + i);
    mirroring_ = at(8);
    break;
  case 75:
    prg8_[0] = at(0); prg8_[1] = at(1); prg8_[2] = at(2);
    chrLo_ = at(3); chrHi_ = at(4); chrHigh_[0] = at(5); chrHigh_[1] = at(6);
    break;
  case 16:
    prgBank_ = at(0);
    for (std::size_t i = 0; i < mapperChr_.size(); ++i) mapperChr_[i] = at(1 + i);
    irqEnabled_ = at(9) != 0;
    cycleCounter_ = static_cast<std::uint16_t>(at(10) | (at(11) << 8));
    mirroring_ = at(12);
    break;
  case 23: case 25:
    prg8_[0] = at(0); prg8_[1] = at(1);
    for (std::size_t i = 0; i < mapperChr_.size(); ++i) mapperChr_[i] = at(2 + i);
    irqLatch_ = at(10); irqCounter_ = at(11);
    irqEnabled_ = (at(13) & 1) != 0; irqEnableAfter_ = (at(13) & 2) != 0; irqCycleMode_ = (at(13) & 4) != 0;
    cpuPrescaler_ = at(14); mirroring_ = at(15);
    break;
  case 69:
    mapperCommand_ = at(0);
    for (std::size_t i = 0; i < mapperChr_.size(); ++i) mapperChr_[i] = at(1 + i);
    prg6000_ = at(9); prg8_[0] = at(10); prg8_[1] = at(11); prg8_[2] = at(12);
    ramSelected_ = (at(13) & 1) != 0; ramWriteProtected_ = (at(13) & 2) != 0;
    irqEnabled_ = (at(13) & 4) != 0; irqCountEnabled_ = (at(13) & 8) != 0;
    cycleCounter_ = static_cast<std::uint16_t>(at(14) | (at(15) << 8));
    mirroring_ = at(16);
    break;
  default: break;
  }
  ++mapperEpoch_;
}

} // namespace nes
