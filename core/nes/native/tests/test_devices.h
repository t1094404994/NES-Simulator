#pragma once

#include "../src/ppu.h"
#include "../src/system_bus.h"

#include <stdexcept>

class TestDevices : public nes::CpuDevices {
public:
  nes::Ppu* ppu = nullptr;
  nes::Cpu* cpu = nullptr;
  nes::SystemBus* bus = nullptr;
  unsigned dmaCount = 0;

  std::uint8_t readPpu(std::uint8_t reg) override {
    if (!ppu) throw std::logic_error("PPU not connected");
    switch (reg) {
    case 2: return ppu->readStatus();
    case 4: return ppu->readOamData();
    case 7: return ppu->readData();
    default: throw std::logic_error("unexpected PPU register read");
    }
  }
  void writePpu(std::uint8_t reg, std::uint8_t value) override {
    if (!ppu) throw std::logic_error("PPU not connected");
    switch (reg) {
    case 0: ppu->writeCtrl(value); break;
    case 1: ppu->writeMask(value); break;
    case 3: ppu->writeOamAddress(value); break;
    case 4: ppu->writeOamData(value); break;
    case 5: ppu->writeScroll(value); break;
    case 6: ppu->writeAddress(value); break;
    case 7: ppu->writeData(value); break;
    default: throw std::logic_error("unexpected PPU register write");
    }
  }
  std::uint8_t readApuStatus() override { return 0; }
  void writeApu(std::uint8_t, std::uint8_t) override {}
  void startOamDma(std::uint8_t page) override {
    if (!ppu || !cpu || !bus) throw std::logic_error("DMA devices not connected");
    ++dmaCount;
    cpu->dmaSleep();
    ppu->oamDma(bus->readPage(page));
  }
  void batteryDirty() override { throw std::runtime_error("unexpected battery save write"); }
  void acknowledgeMapperIrq() override {
    if (!cpu) throw std::logic_error("CPU not connected");
    cpu->clearIrq();
  }
};
