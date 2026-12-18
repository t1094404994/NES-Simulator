#include "../include/nes.h"
#include "cartridge.h"
#include "controller.h"
#include "apu.h"
#include "ppu.h"
#include "system_bus.h"

#include <array>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <exception>
#include <new>
#include <stdexcept>
#include <vector>

struct nes_handle : nes::CpuDevices {
  nes::Cartridge cartridge;
  std::array<nes::Controller, 2> controllers;
  nes::SystemBus bus;
  nes::Cpu cpu;
  nes::PpuBus ppuBus;
  nes::Ppu ppu;
  nes::Apu apu;
  bool loaded = false;
  bool frameReady = false;
  bool videoReady = false;
  bool failed = false;
  bool saveDirty = false;
  bool clocksMapperCpu = false;
  std::vector<std::uint8_t> romImage;
  std::array<char, 256> error{};

  nes_handle()
      : bus(cartridge, controllers[0], controllers[1], *this),
        cpu(bus), ppuBus(cartridge), ppu(ppuBus, cpu), apu(bus, cpu) {}

  std::uint8_t readPpu(std::uint8_t reg) override {
    switch (reg) {
    case 2: return ppu.readStatus();
    case 4: return ppu.readOamData();
    case 7: return ppu.readData();
    default: throw std::logic_error("unexpected PPU register read");
    }
  }
  void writePpu(std::uint8_t reg, std::uint8_t value) override {
    switch (reg) {
    case 0: ppu.writeCtrl(value); break;
    case 1: ppu.writeMask(value); break;
    case 3: ppu.writeOamAddress(value); break;
    case 4: ppu.writeOamData(value); break;
    case 5: ppu.writeScroll(value); break;
    case 6: ppu.writeAddress(value); break;
    case 7: ppu.writeData(value); break;
    default: throw std::logic_error("unexpected PPU register write");
    }
  }
  std::uint8_t readApuStatus() override { return apu.readStatus(); }
  void writeApu(std::uint8_t reg, std::uint8_t value) override {
    apu.write(reg, value, cpu.cycleFrame());
  }
  void startOamDma(std::uint8_t page) override {
    cpu.dmaSleep();
    ppu.oamDma(bus.readPage(page));
  }
  void batteryDirty() override { saveDirty = true; }
  void acknowledgeMapperIrq() override { cpu.clearIrq(); }
};

extern "C" {

nes_handle* nes_create(void) {
  return new (std::nothrow) nes_handle;
}

void nes_destroy(nes_handle* handle) {
  delete handle;
}

nes_status nes_load_rom(nes_handle* handle, const uint8_t* data, size_t size) {
  if (handle == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  nes_status result;
  try {
    result = handle->cartridge.load(data, size);
  } catch (const std::bad_alloc&) {
    return NES_OUT_OF_MEMORY;
  }
  if (result == NES_OK) {
    handle->cpu.reset();
    handle->ppu.reset();
    handle->apu.reset();
    handle->ppuBus.reset();
    for (auto& controller : handle->controllers) {
      controller.reset();
    }
    handle->romImage.assign(data, data + size);
    handle->loaded = true;
    handle->clocksMapperCpu = handle->cartridge.mapperNumber() == 16 ||
        handle->cartridge.mapperNumber() == 23 || handle->cartridge.mapperNumber() == 25 ||
        handle->cartridge.mapperNumber() == 69;
    handle->frameReady = handle->videoReady = handle->failed = handle->saveDirty = false;
    handle->error[0] = '\0';
  }
  return result;
}

nes_status nes_set_button(nes_handle* handle, int32_t player,
                          int32_t button, int32_t pressed) {
  if (handle == nullptr || player < 1 || player > 2 ||
      button < NES_BUTTON_A || button > NES_BUTTON_RIGHT ||
      (pressed != 0 && pressed != 1)) {
    return NES_INVALID_ARGUMENT;
  }
  handle->controllers[static_cast<std::size_t>(player - 1)].setButton(
      static_cast<nes::Button>(button), pressed != 0);
  return NES_OK;
}

nes_status nes_set_audio_enabled(nes_handle* handle, int32_t enabled) {
  if (handle == nullptr || (enabled != 0 && enabled != 1)) return NES_INVALID_ARGUMENT;
  handle->apu.setOutputEnabled(enabled != 0);
  return NES_OK;
}

static nes_status step_frame(nes_handle* handle, bool outputPixels) {
  if (handle == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  if (handle->failed) return NES_INTERNAL_ERROR;
  handle->frameReady = false;
  handle->videoReady = false;
  handle->error[0] = '\0';
  try {
    handle->ppu.setOutputPixels(outputPixels);
    const auto previous = handle->ppu.frameFinished();
    if (handle->clocksMapperCpu) {
      while (handle->ppu.frameFinished() == previous) {
        const auto scanline = handle->ppu.scanline();
        handle->ppu.step(); handle->ppu.step(); handle->ppu.step();
        handle->cpu.tick();
        if (handle->cartridge.clockMapperCpu()) handle->cpu.requestIrq();
        const auto current = handle->ppu.scanline();
        if (current != scanline &&
            (current == 65 || current == 130 || current == 195 || current == 260)) {
          handle->apu.step(handle->cpu.cycleFrame());
        }
      }
    } else {
      while (handle->ppu.frameFinished() == previous) {
        const auto scanline = handle->ppu.scanline();
        handle->ppu.step(); handle->ppu.step(); handle->ppu.step();
        handle->cpu.tick();
        const auto current = handle->ppu.scanline();
        if (current != scanline &&
            (current == 65 || current == 130 || current == 195 || current == 260)) {
          handle->apu.step(handle->cpu.cycleFrame());
        }
      }
    }
    handle->cpu.finishFrame();
    handle->apu.finish();
    handle->frameReady = true;
    handle->videoReady = outputPixels;
    return NES_OK;
  } catch (const std::exception& error) {
    handle->failed = true;
    std::snprintf(handle->error.data(), handle->error.size(), "%s", error.what());
    return NES_INTERNAL_ERROR;
  }
}

nes_status nes_step_frame(nes_handle* handle) {
  return step_frame(handle, true);
}

nes_status nes_step_frame_no_video(nes_handle* handle) {
  return step_frame(handle, false);
}

static nes_status step_frames(nes_handle* handle, uint32_t count, float* audio,
                              size_t capacity, uint32_t* completed,
                              bool outputLast) {
  if (handle == nullptr || audio == nullptr || completed == nullptr || count == 0 || count > 16) {
    return NES_INVALID_ARGUMENT;
  }
  if (capacity < static_cast<size_t>(count) * nes::Apu::samplesPerFrame) return NES_BUFFER_TOO_SMALL;
  *completed = 0;
  for (uint32_t i = 0; i < count; ++i) {
    const auto status = step_frame(handle, outputLast && i + 1 == count);
    if (status != NES_OK) return status;
    const auto& samples = handle->apu.samples();
    std::copy(samples.begin(), samples.end(), audio + static_cast<size_t>(i) * samples.size());
    ++*completed;
  }
  return NES_OK;
}

nes_status nes_step_frames(nes_handle* handle, uint32_t count, float* audio,
                           size_t capacity, uint32_t* completed) {
  return step_frames(handle, count, audio, capacity, completed, true);
}

nes_status nes_step_frames_no_video(nes_handle* handle, uint32_t count, float* audio,
                                    size_t capacity, uint32_t* completed) {
  return step_frames(handle, count, audio, capacity, completed, false);
}

nes_status nes_get_frame(nes_handle* handle, const uint8_t** data, size_t* size) {
  if (handle == nullptr || data == nullptr || size == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  if (handle->failed) return NES_INTERNAL_ERROR;
  if (!handle->videoReady) return NES_NO_FRAME;
  *data = handle->ppu.frame().data();
  *size = handle->ppu.frame().size();
  return NES_OK;
}

nes_status nes_get_audio(nes_handle* handle, const float** samples, size_t* count,
                         uint32_t* sample_rate) {
  if (handle == nullptr || samples == nullptr || count == nullptr || sample_rate == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  if (handle->failed) return NES_INTERNAL_ERROR;
  if (!handle->frameReady) return NES_NO_FRAME;
  *samples = handle->apu.samples().data();
  *count = handle->apu.samples().size();
  *sample_rate = nes::Apu::sampleRate;
  return NES_OK;
}

const char* nes_last_error(const nes_handle* handle) {
  return handle == nullptr ? nullptr : handle->error.data();
}

nes_status nes_get_save_size(nes_handle* handle, size_t* size) {
  if (handle == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  return handle->cartridge.saveSize(size);
}

nes_status nes_export_save(nes_handle* handle, uint8_t* data, size_t capacity) {
  if (handle == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  return handle->cartridge.exportSave(data, capacity);
}

nes_status nes_import_save(nes_handle* handle, const uint8_t* data, size_t size) {
  if (handle == nullptr) {
    return NES_INVALID_ARGUMENT;
  }
  return handle->cartridge.importSave(data, size);
}

} // extern "C"

namespace {

constexpr char kMagic[4] = {'N', 'S', 'T', '1'};

std::uint32_t fnv1a(const std::uint8_t* data, std::size_t size) {
  std::uint32_t hash = 0x811c9dc5u;
  for (std::size_t i = 0; i < size; ++i) {
    hash ^= data[i];
    hash *= 0x01000193u;
  }
  return hash;
}

struct Writer {
  std::vector<std::uint8_t> bytes;
  void u8(unsigned value) { bytes.push_back(static_cast<std::uint8_t>(value)); }
  void u16(unsigned value) { u8(value); u8(value >> 8); }
  void u32(std::uint32_t value) { u16(value); u16(value >> 16); }
  void i16(int value) { u16(static_cast<unsigned>(value)); }
  void i32(int value) { u32(static_cast<std::uint32_t>(value)); }
  void raw(const std::uint8_t* data, std::size_t size) { bytes.insert(bytes.end(), data, data + size); }
  void block(const std::vector<std::uint8_t>& data) {
    u16(static_cast<unsigned>(data.size()));
    if (!data.empty()) raw(data.data(), data.size());
  }
};

std::vector<std::uint8_t> buildState(nes_handle* handle) {
  Writer writer;
  for (char ch : kMagic) writer.u8(static_cast<unsigned>(ch));
  writer.u16(1);
  writer.u8(handle->cartridge.mapperNumber());
  writer.u8(2);
  writer.u32(fnv1a(handle->romImage.data(), handle->romImage.size()));
  writer.u8(0);
  const auto& cpu = handle->cpu.state();
  writer.u16(cpu.pc);
  writer.u8(cpu.a); writer.u8(cpu.x); writer.u8(cpu.y); writer.u8(cpu.sp); writer.u8(cpu.status);
  writer.u8(handle->cpu.nmiPending() ? 1 : 0);
  writer.u32(static_cast<std::uint32_t>(handle->cpu.cycleFrame()));
  writer.u16(handle->cpu.irqLine());
  std::array<std::uint8_t, 2048> ram{};
  handle->bus.copyRam(ram.data());
  writer.raw(ram.data(), ram.size());
  const auto ppu = handle->ppu.view();
  writer.u8(ppu.ctrl); writer.u8(ppu.mask); writer.u8(ppu.status); writer.u8(ppu.oamAddress);
  writer.u8(ppu.addressLatch ? 1 : 0); writer.u8(ppu.fineX); writer.u8(ppu.dataBuffer);
  writer.u8(ppu.evenFrame ? 1 : 0);
  writer.i16(ppu.scanline); writer.u16(static_cast<unsigned>(ppu.dot)); writer.i32(ppu.frameFinished);
  writer.i16(ppu.nmiDelayDots); writer.u8(ppu.suppressVblank ? 1 : 0);
  writer.u16(ppu.address); writer.u16(ppu.tempAddress);
  std::array<std::uint8_t, 256> oam{};
  std::array<std::uint8_t, 32> palette{};
  std::array<std::uint8_t, 4096> names{};
  handle->ppu.copyOam(oam.data());
  handle->ppuBus.copyPalette(palette.data());
  handle->ppuBus.copyNametables(names.data());
  writer.raw(oam.data(), oam.size());
  writer.raw(palette.data(), palette.size());
  writer.raw(names.data(), names.size());
  writer.u8(handle->controllers[0].buttonBits());
  writer.u8(handle->controllers[1].buttonBits());
  writer.u8(handle->controllers[0].strobe() ? 1 : 0);
  writer.u8(handle->controllers[1].strobe() ? 1 : 0);
  std::array<std::uint8_t, 24> apu{};
  handle->apu.copyRegisters(apu.data());
  writer.raw(apu.data(), apu.size());
  writer.u8(0);
  writer.u16(0);
  std::vector<std::uint8_t> prg, chr, extra, eeprom, regs;
  handle->cartridge.exportMachine(prg, chr, extra, eeprom, regs);
  writer.block(prg); writer.block(chr); writer.block(extra); writer.block(eeprom); writer.block(regs);
  return writer.bytes;
}

struct Reader {
  const std::uint8_t* data;
  std::size_t size;
  std::size_t offset = 0;
  bool ok = true;
  void need(std::size_t count) { if (offset + count > size) ok = false; }
  std::uint8_t u8() { need(1); if (!ok) return 0; return data[offset++]; }
  unsigned u16() { return u8() | (static_cast<unsigned>(u8()) << 8); }
  std::uint32_t u32() { return u16() | (static_cast<std::uint32_t>(u16()) << 16); }
  int i16() { const auto value = u16(); return value & 0x8000 ? static_cast<int>(value) - 0x10000 : static_cast<int>(value); }
  int i32() { return static_cast<int>(u32()); }
  const std::uint8_t* take(std::size_t count) {
    need(count);
    if (!ok) return data;
    const auto pointer = data + offset;
    offset += count;
    return pointer;
  }
};

nes_status applyState(nes_handle* handle, const std::uint8_t* data, std::size_t size) {
  Reader reader{data, size};
  if (reader.u8() != 'N' || reader.u8() != 'S' || reader.u8() != 'T' || reader.u8() != '1') return NES_INVALID_STATE;
  if (reader.u16() != 1) return NES_INVALID_STATE;
  const auto mapper = reader.u8();
  reader.u8();
  const auto hash = reader.u32();
  if (!reader.ok || mapper != handle->cartridge.mapperNumber()) return NES_INVALID_STATE;
  if (hash != fnv1a(handle->romImage.data(), handle->romImage.size())) return NES_INVALID_STATE;
  reader.take(reader.u8());
  nes::CpuState cpu;
  cpu.pc = static_cast<std::uint16_t>(reader.u16());
  cpu.a = reader.u8(); cpu.x = reader.u8(); cpu.y = reader.u8(); cpu.sp = reader.u8(); cpu.status = reader.u8();
  const auto nmi = reader.u8() != 0;
  const auto cycleFrame = static_cast<int>(reader.u32());
  const auto irq = reader.u16();
  const auto ram = reader.take(2048);
  nes::Ppu::View ppu;
  ppu.ctrl = reader.u8(); ppu.mask = reader.u8(); ppu.status = reader.u8(); ppu.oamAddress = reader.u8();
  ppu.addressLatch = reader.u8() != 0; ppu.fineX = reader.u8(); ppu.dataBuffer = reader.u8(); ppu.evenFrame = reader.u8() != 0;
  ppu.scanline = reader.i16(); ppu.dot = static_cast<int>(reader.u16()); ppu.frameFinished = reader.i32();
  ppu.nmiDelayDots = reader.i16(); ppu.suppressVblank = reader.u8() != 0;
  ppu.address = static_cast<std::uint16_t>(reader.u16());
  ppu.tempAddress = static_cast<std::uint16_t>(reader.u16());
  const auto oam = reader.take(256);
  const auto palette = reader.take(32);
  const auto names = reader.take(4096);
  const auto button1 = reader.u8();
  const auto button2 = reader.u8();
  const auto strobe1 = reader.u8() != 0;
  const auto strobe2 = reader.u8() != 0;
  const auto apu = reader.take(24);
  const auto frameIrq = reader.u8() != 0;
  const auto clock = static_cast<int>(reader.u16());
  const auto prgSize = reader.u16();
  const auto prg = reader.take(prgSize);
  const auto chrSize = reader.u16();
  const auto chr = reader.take(chrSize);
  const auto extraSize = reader.u16();
  const auto extra = reader.take(extraSize);
  const auto eepromSize = reader.u16();
  const auto eeprom = reader.take(eepromSize);
  const auto regsSize = reader.u16();
  const auto regs = reader.take(regsSize);
  if (!reader.ok || reader.offset != reader.size) return NES_INVALID_STATE;
  handle->cpu.importArch(cpu, nmi, irq, cycleFrame);
  handle->bus.replaceRam(ram);
  handle->ppu.applyView(ppu);
  handle->ppu.replaceOam(oam);
  handle->ppuBus.replacePalette(palette);
  handle->ppuBus.replaceNametables(names);
  handle->controllers[0].applyButtons(button1, strobe1);
  handle->controllers[1].applyButtons(button2, strobe2);
  handle->apu.replayRegisters(apu, frameIrq, clock);
  handle->cartridge.importMachine(prg, prgSize, chr, chrSize, extra, extraSize, eeprom, eepromSize, regs, regsSize);
  return NES_OK;
}

} // namespace

extern "C" {

nes_status nes_get_state_size(nes_handle* handle, size_t* size) {
  if (handle == nullptr || size == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  *size = buildState(handle).size();
  return NES_OK;
}

nes_status nes_export_state(nes_handle* handle, uint8_t* data, size_t capacity) {
  if (handle == nullptr || data == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  const auto state = buildState(handle);
  if (capacity < state.size()) return NES_BUFFER_TOO_SMALL;
  std::copy(state.begin(), state.end(), data);
  return NES_OK;
}

nes_status nes_import_state(nes_handle* handle, const uint8_t* data, size_t size) {
  if (handle == nullptr || data == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  return applyState(handle, data, size);
}

nes_status nes_set_cheats(nes_handle* handle, const uint8_t* data, size_t size) {
  if (handle == nullptr || (data == nullptr && size != 0) || size % 5 != 0 || size > 40) {
    return NES_INVALID_ARGUMENT;
  }
  if (!handle->loaded) return NES_NO_ROM;
  handle->bus.setCheats(data, size);
  return NES_OK;
}

nes_status nes_take_save_dirty(nes_handle* handle, int32_t* dirty) {
  if (handle == nullptr || dirty == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  if (!handle->cartridge.hasBattery()) return NES_NO_BATTERY;
  *dirty = handle->saveDirty ? 1 : 0;
  handle->saveDirty = false;
  return NES_OK;
}

} // extern "C"
