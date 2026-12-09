#include "../include/nes.h"
#include "cartridge.h"
#include "controller.h"
#include "apu.h"
#include "ppu.h"
#include "system_bus.h"

#include <array>
#include <algorithm>
#include <cstdio>
#include <exception>
#include <new>
#include <stdexcept>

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

nes_status nes_take_save_dirty(nes_handle* handle, int32_t* dirty) {
  if (handle == nullptr || dirty == nullptr) return NES_INVALID_ARGUMENT;
  if (!handle->loaded) return NES_NO_ROM;
  if (!handle->cartridge.hasBattery()) return NES_NO_BATTERY;
  *dirty = handle->saveDirty ? 1 : 0;
  handle->saveDirty = false;
  return NES_OK;
}

} // extern "C"
