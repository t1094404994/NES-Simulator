#pragma once

#include "cpu.h"
#include "ppu_bus.h"

#include <array>
#include <cstdint>

namespace nes {

class Ppu {
public:
  Ppu(PpuBus& bus, Cpu& cpu) : bus_(bus), cpu_(cpu) {}
  void reset();
  void step();
  void setOutputPixels(bool enabled) { outputPixels_ = enabled; }
  void writeCtrl(std::uint8_t value);
  void writeMask(std::uint8_t value);
  std::uint8_t readStatus();
  void writeOamAddress(std::uint8_t value);
  void writeOamData(std::uint8_t value);
  std::uint8_t readOamData() const;
  void writeScroll(std::uint8_t value);
  void writeAddress(std::uint8_t value);
  void writeData(std::uint8_t value);
  std::uint8_t readData();
  void oamDma(const std::array<std::uint8_t, 256>& page);

  int scanline() const { return scanline_; }
  int dot() const { return dot_; }
  int frameIndex() const { return frameIndex_; }
  int frameFinished() const { return frameFinished_; }
  struct View {
    std::uint8_t ctrl = 0;
    std::uint8_t mask = 0;
    std::uint8_t status = 0;
    std::uint8_t oamAddress = 0;
    std::uint8_t fineX = 0;
    std::uint8_t dataBuffer = 0;
    bool addressLatch = true;
    bool evenFrame = true;
    bool suppressVblank = false;
    int scanline = -1;
    int dot = 0;
    int frameFinished = -1;
    int nmiDelayDots = 0;
    std::uint16_t address = 0;
    std::uint16_t tempAddress = 0;
  };
  View view() const;
  void applyView(const View& view);
  void copyOam(std::uint8_t* destination) const;
  void replaceOam(const std::uint8_t* source);
  std::uint8_t status() const { return status_; }
  std::uint16_t address() const { return address_; }
  const std::array<std::uint8_t, 256 * 240 * 4>& frame() const { return frame_; }

private:
  bool rendering() const { return (mask_ & 0x18) != 0; }
  void fetchBackground();
  void refreshSprites(int y);
  void renderPixel(int x, int y);
  unsigned spriteZeroLimit() const;
  void incrementY();
  void copyHorizontal();
  void copyVertical();

  PpuBus& bus_;
  Cpu& cpu_;
  OamRam oam_;
  std::array<std::uint8_t, 256 * 240 * 4> frame_{};
  std::array<std::uint8_t, 8> spriteIndices_{};
  std::array<std::uint8_t, 8> spriteX_{};
  std::array<std::uint8_t, 8> spriteAttr_{};
  std::array<std::uint8_t, 8> spriteLow_{};
  std::array<std::uint8_t, 8> spriteHigh_{};
  std::uint16_t address_ = 0;
  std::uint16_t tempAddress_ = 0;
  std::uint8_t ctrl_ = 0;
  std::uint8_t mask_ = 0;
  std::uint8_t status_ = 0;
  std::uint8_t oamAddress_ = 0;
  std::uint8_t fineX_ = 0;
  std::uint8_t dataBuffer_ = 0;
  std::uint8_t spriteCount_ = 0;
  std::uint8_t bgLow_ = 0;
  std::uint8_t bgHigh_ = 0;
  std::uint8_t bgPalette_ = 0;
  int scanline_ = -1;
  int dot_ = 0;
  int frameIndex_ = 0;
  int frameFinished_ = -1;
  int nmiDelayDots_ = 0;
  int bgLine_ = -2;
  int spriteLine_ = -2;
  bool addressLatch_ = true;
  bool evenFrame_ = true;
  bool suppressVblank_ = false;
  bool bgValid_ = false;
  bool outputPixels_ = true;
  std::uint64_t renderEpoch_ = 0;
  std::uint64_t oamEpoch_ = 0;
  std::uint64_t bgRenderEpoch_ = 0;
  std::uint64_t bgVramEpoch_ = 0;
  std::uint64_t spriteRenderEpoch_ = 0;
  std::uint64_t spriteVramEpoch_ = 0;
  std::uint64_t spriteOamEpoch_ = 0;
};

} // namespace nes
