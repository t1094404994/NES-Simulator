#include "ppu.h"

namespace nes {
namespace {

constexpr std::array<std::array<std::uint8_t, 3>, 64> palette{{
  {{0x1d,0x1d,0x1d}}, {{0x09,0x06,0x23}}, {{0x00,0x00,0x2a}}, {{0x11,0x00,0x27}},
  {{0x23,0x00,0x1d}}, {{0x2a,0x00,0x04}}, {{0x29,0x00,0x00}}, {{0x1f,0x02,0x00}},
  {{0x10,0x0b,0x00}}, {{0x00,0x11,0x00}}, {{0x00,0x14,0x00}}, {{0x00,0x0f,0x05}},
  {{0x06,0x0f,0x17}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}},
  {{0x2f,0x2f,0x2f}}, {{0x00,0x1c,0x3b}}, {{0x08,0x0e,0x3b}}, {{0x20,0x00,0x3c}},
  {{0x2f,0x00,0x2f}}, {{0x39,0x00,0x16}}, {{0x36,0x0a,0x00}}, {{0x32,0x13,0x03}},
  {{0x22,0x1c,0x00}}, {{0x00,0x25,0x00}}, {{0x00,0x2a,0x00}}, {{0x00,0x24,0x0e}},
  {{0x00,0x20,0x22}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}},
  {{0x3f,0x3f,0x3f}}, {{0x0f,0x2f,0x3f}}, {{0x17,0x25,0x3f}}, {{0x33,0x22,0x3f}},
  {{0x3d,0x1e,0x3f}}, {{0x3f,0x1d,0x2d}}, {{0x3f,0x1d,0x18}}, {{0x3f,0x26,0x0e}},
  {{0x3c,0x2f,0x0f}}, {{0x20,0x34,0x04}}, {{0x13,0x37,0x12}}, {{0x16,0x3e,0x26}},
  {{0x00,0x3a,0x36}}, {{0x1e,0x1e,0x1e}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}},
  {{0x3f,0x3f,0x3f}}, {{0x2a,0x39,0x3f}}, {{0x31,0x35,0x3f}}, {{0x35,0x32,0x3f}},
  {{0x3f,0x31,0x3f}}, {{0x3f,0x31,0x36}}, {{0x3f,0x2f,0x2c}}, {{0x3f,0x36,0x2a}},
  {{0x3f,0x39,0x28}}, {{0x38,0x3f,0x28}}, {{0x2a,0x3c,0x2f}}, {{0x2c,0x3f,0x33}},
  {{0x27,0x3f,0x3c}}, {{0x31,0x31,0x31}}, {{0x00,0x00,0x00}}, {{0x00,0x00,0x00}},
}};

} // namespace

Ppu::View Ppu::view() const {
  return {
    ctrl_, mask_, status_, oamAddress_, fineX_, dataBuffer_,
    addressLatch_, evenFrame_, suppressVblank_,
    scanline_, dot_, frameFinished_, nmiDelayDots_,
    address_, tempAddress_,
  };
}

void Ppu::applyView(const View& view) {
  ctrl_ = view.ctrl;
  mask_ = view.mask;
  status_ = view.status;
  oamAddress_ = view.oamAddress;
  fineX_ = view.fineX;
  dataBuffer_ = view.dataBuffer;
  addressLatch_ = view.addressLatch;
  evenFrame_ = view.evenFrame;
  suppressVblank_ = view.suppressVblank;
  scanline_ = view.scanline;
  dot_ = view.dot;
  frameFinished_ = view.frameFinished;
  nmiDelayDots_ = view.nmiDelayDots;
  address_ = view.address;
  tempAddress_ = view.tempAddress;
  bgValid_ = false;
  bgLine_ = spriteLine_ = -2;
  ++renderEpoch_;
  ++oamEpoch_;
}

void Ppu::copyOam(std::uint8_t* destination) const { oam_.copyBytes(destination); }
void Ppu::replaceOam(const std::uint8_t* source) { oam_.replaceBytes(source); }

void Ppu::reset() {
  ctrl_ = mask_ = status_ = oamAddress_ = fineX_ = dataBuffer_ = spriteCount_ = 0;
  address_ = tempAddress_ = 0;
  addressLatch_ = evenFrame_ = true;
  suppressVblank_ = bgValid_ = false;
  scanline_ = -1;
  dot_ = frameIndex_ = nmiDelayDots_ = 0;
  frameFinished_ = -1;
  bgLine_ = spriteLine_ = -2;
  frame_.fill(0);
  spriteIndices_.fill(0);
  oam_.reset();
  ++renderEpoch_;
  ++oamEpoch_;
}

void Ppu::writeCtrl(std::uint8_t value) {
  const bool wasNmi = (ctrl_ & 0x80) != 0;
  ctrl_ = value;
  if ((ctrl_ & 0x80) == 0) {
    nmiDelayDots_ = 0;
  } else if (!wasNmi && (status_ & 0x80) != 0 && !(scanline_ == -1 && dot_ == 1)) {
    cpu_.requestNmi(1);
  }
  tempAddress_ = static_cast<std::uint16_t>((tempAddress_ & 0xf3ff) | ((value & 3) << 10));
  ++renderEpoch_;
}

void Ppu::writeMask(std::uint8_t value) { mask_ = value; ++renderEpoch_; }

std::uint8_t Ppu::readStatus() {
  const auto value = status_;
  if (scanline_ == 241 && dot_ == 1) suppressVblank_ = true;
  nmiDelayDots_ = 0;
  status_ &= 0x7f;
  addressLatch_ = true;
  return value;
}

void Ppu::writeOamAddress(std::uint8_t value) { oamAddress_ = value; }
void Ppu::writeOamData(std::uint8_t value) { oam_.write(oamAddress_++, value); ++oamEpoch_; }
std::uint8_t Ppu::readOamData() const { return oam_.read(oamAddress_); }

void Ppu::writeScroll(std::uint8_t value) {
  if (addressLatch_) {
    tempAddress_ = static_cast<std::uint16_t>((tempAddress_ & 0xffe0) | (value >> 3));
    fineX_ = value & 7;
  } else {
    tempAddress_ = static_cast<std::uint16_t>((tempAddress_ & 0x8c1f) |
        ((value >> 3) << 5) | ((value & 7) << 12));
  }
  addressLatch_ = !addressLatch_;
  ++renderEpoch_;
}

void Ppu::writeAddress(std::uint8_t value) {
  if (addressLatch_) {
    tempAddress_ = static_cast<std::uint16_t>((tempAddress_ & 0xff) | ((value & 0x3f) << 8));
  } else {
    tempAddress_ = static_cast<std::uint16_t>((tempAddress_ & 0xff00) | value);
    address_ = tempAddress_;
  }
  addressLatch_ = !addressLatch_;
  ++renderEpoch_;
}

void Ppu::writeData(std::uint8_t value) {
  bus_.write(address_, value);
  address_ = static_cast<std::uint16_t>(address_ + ((ctrl_ & 4) ? 32 : 1));
}

std::uint8_t Ppu::readData() {
  auto value = bus_.read(address_);
  if (address_ < 0x3f00) {
    const auto previous = dataBuffer_;
    dataBuffer_ = value;
    value = previous;
  } else {
    dataBuffer_ = value;
  }
  address_ = static_cast<std::uint16_t>(address_ + ((ctrl_ & 4) ? 32 : 1));
  return value;
}

void Ppu::oamDma(const std::array<std::uint8_t, 256>& page) {
  auto address = oamAddress_;
  for (const auto value : page) oam_.write(address++, value);
  ++oamEpoch_;
}

void Ppu::copyHorizontal() {
  address_ = static_cast<std::uint16_t>((address_ & ~0x041f) | (tempAddress_ & 0x041f));
}
void Ppu::copyVertical() {
  address_ = static_cast<std::uint16_t>((address_ & ~0x7be0) | (tempAddress_ & 0x7be0));
}

void Ppu::incrementY() {
  const int fineY = (address_ >> 12) & 7;
  if (fineY != 7) {
    address_ = static_cast<std::uint16_t>(address_ + 0x1000);
    return;
  }
  address_ &= 0x8fff;
  const int coarseY = (address_ >> 5) & 31;
  if (coarseY == 29) {
    address_ &= 0xfc1f;
    address_ ^= 0x0800;
  } else if (coarseY == 31) {
    address_ &= 0xfc1f;
  } else {
    address_ = static_cast<std::uint16_t>(address_ + 0x20);
  }
}

void Ppu::fetchBackground() {
  const auto tile = bus_.read(static_cast<std::uint16_t>(0x2000 | (address_ & 0x0fff)));
  const auto pattern = static_cast<std::uint16_t>(tile * 16 + ((address_ >> 12) & 7) + ((ctrl_ & 0x10) ? 0x1000 : 0));
  bgLow_ = bus_.read(pattern);
  bgHigh_ = bus_.read(pattern + 8);
  const auto x = address_ & 0x1f;
  const auto y = (address_ >> 5) & 0x1f;
  const auto table = (address_ >> 10) & 3;
  const auto attribute = bus_.read(static_cast<std::uint16_t>(0x23c0 + table * 0x400 + ((y >> 2) << 3) + ((x >> 2) & 7)));
  bgPalette_ = static_cast<std::uint8_t>((attribute >> (((y & 2) << 1) + (x & 2))) & 3);
}

void Ppu::refreshSprites(int y) {
  for (unsigned i = 0; i < spriteCount_; ++i) {
    const auto offset = static_cast<std::uint8_t>(spriteIndices_[i] * 4);
    const auto locY = oam_.read(offset);
    const auto tile = oam_.read(static_cast<std::uint8_t>(offset + 1));
    const auto attr = oam_.read(static_cast<std::uint8_t>(offset + 2));
    spriteX_[i] = oam_.read(static_cast<std::uint8_t>(offset + 3));
    spriteAttr_[i] = attr;
    int row = (y - 1 - locY) & 0xff;
    int pattern;
    if (ctrl_ & 0x20) {
      if (attr & 0x80) row = (15 - row) & 0xff;
      const auto base = (tile & 1) * 0x1000 + (tile & 0xfe) * 16;
      pattern = base + (row >= 8 ? 16 : 0) + (row & 7);
    } else {
      if (attr & 0x80) row = 7 - row;
      pattern = tile * 16 + (row & 7) + ((ctrl_ & 8) ? 0x1000 : 0);
    }
    spriteLow_[i] = bus_.read(static_cast<std::uint16_t>(pattern));
    spriteHigh_[i] = bus_.read(static_cast<std::uint16_t>(pattern + 8));
  }
  spriteLine_ = y;
  spriteRenderEpoch_ = renderEpoch_;
  spriteVramEpoch_ = bus_.epoch();
  spriteOamEpoch_ = oamEpoch_;
}

void Ppu::renderPixel(int x, int y) {
  int bgColor = 0, spriteColor = 0, bgAddress = 0, spriteAddress = 0;
  bool spriteBehind = true;
  if (mask_ & 0x08) {
    const int xInTile = (x + fineX_) % 8;
    if (x >= 8 || (mask_ & 0x02)) {
      if (xInTile == 0 || !bgValid_ || bgLine_ != y ||
          bgRenderEpoch_ != renderEpoch_ || bgVramEpoch_ != bus_.epoch()) {
        fetchBackground();
        bgValid_ = true;
        bgLine_ = y;
        bgRenderEpoch_ = renderEpoch_;
        bgVramEpoch_ = bus_.epoch();
      }
      const int shift = 7 - xInTile;
      bgColor = (((bgHigh_ >> shift) & 1) << 1) | ((bgLow_ >> shift) & 1);
      bgAddress = 0x3f00 + (bgPalette_ << 2) + bgColor;
    } else if (xInTile == 0) {
      bgValid_ = false;
    }
    if (xInTile == 7) {
      if ((address_ & 0x1f) == 31) {
        address_ = static_cast<std::uint16_t>((address_ & ~0x1f) ^ 0x400);
      } else {
        ++address_;
      }
    }
  }
  if ((mask_ & 0x10) && (x >= 8 || (mask_ & 0x04))) {
    if (spriteLine_ != y || spriteRenderEpoch_ != renderEpoch_ ||
        spriteVramEpoch_ != bus_.epoch() || spriteOamEpoch_ != oamEpoch_) {
      refreshSprites(y);
    }
    const unsigned spriteLimit = outputPixels_ ? spriteCount_ : spriteZeroLimit();
    for (unsigned i = 0; i < spriteLimit; ++i) {
      int xInTile = x - spriteX_[i];
      if (xInTile < 0 || xInTile >= 8) continue;
      const auto attr = spriteAttr_[i];
      if (attr & 0x40) xInTile = 7 - xInTile;
      const int shift = 7 - xInTile;
      spriteColor = (((spriteHigh_[i] >> shift) & 1) << 1) | ((spriteLow_[i] >> shift) & 1);
      if (spriteColor == 0) continue;
      if (outputPixels_) {
        spriteAddress = 0x3f10 + ((attr & 3) << 2) + spriteColor;
        spriteBehind = (attr & 0x20) != 0;
      }
      if ((status_ & 0x40) == 0 && (mask_ & 0x08) && spriteIndices_[i] == 0 && bgColor != 0) status_ |= 0x40;
      if (outputPixels_) break;
    }
  }
  if (outputPixels_) {
    int paletteAddress = 0x3f00;
    if (bgColor != 0 && (spriteColor == 0 || spriteBehind)) paletteAddress = bgAddress;
    else if (spriteColor != 0) paletteAddress = spriteAddress;
    const auto color = palette[bus_.read(static_cast<std::uint16_t>(paletteAddress)) & 0x3f];
    const auto offset = static_cast<unsigned>((y * 256 + x) * 4);
    frame_[offset] = static_cast<std::uint8_t>(color[0] << 2);
    frame_[offset + 1] = static_cast<std::uint8_t>(color[1] << 2);
    frame_[offset + 2] = static_cast<std::uint8_t>(color[2] << 2);
    frame_[offset + 3] = 255;
  }
}

void Ppu::step() {
  if (nmiDelayDots_ > 0 && --nmiDelayDots_ == 0 && (ctrl_ & 0x80)) cpu_.requestNmi(2);
  if (scanline_ == -1) {
    if (dot_ == 1) status_ &= 0x1f;
    if (dot_ == 258 && rendering()) copyHorizontal();
    if (dot_ >= 280 && dot_ <= 304 && rendering()) copyVertical();
  }
  if (scanline_ >= 0 && scanline_ < 240) {
    if (dot_ > 0 && dot_ <= 256) renderPixel(dot_ - 1, scanline_);
    if (dot_ == 257 && rendering()) incrementY();
    if (dot_ == 258 && rendering()) copyHorizontal();
    if (dot_ == 340) {
      spriteCount_ = 0;
      bool overflow = false;
      const int height = (ctrl_ & 0x20) ? 16 : 8;
      for (unsigned i = 0; i < 64; ++i) {
        const auto y = oam_.read(static_cast<std::uint8_t>(i * 4));
        if (y > scanline_ - height && y <= scanline_) {
          if (spriteCount_ == 8) { overflow = true; break; }
          spriteIndices_[spriteCount_++] = static_cast<std::uint8_t>(i);
        }
      }
      if (overflow) status_ |= 0x20; else status_ &= 0xdf;
    }
  }
  if (dot_ == 260 && scanline_ >= -1 && scanline_ <= 239 && rendering() &&
      bus_.clockMapperIrq()) cpu_.requestIrq();
  if (scanline_ == 240 && dot_ == 0) ++frameFinished_;
  if (scanline_ == 241 && dot_ == 1) {
    if (suppressVblank_) suppressVblank_ = false;
    else {
      status_ |= 0x80;
      if (ctrl_ & 0x80) nmiDelayDots_ = 2;
    }
  }
  if (scanline_ == -1 && dot_ == 338 && !evenFrame_ && rendering()) ++dot_;
  ++dot_;
  if (dot_ == 341) {
    dot_ = 0;
    ++scanline_;
    if (scanline_ >= 261) {
      evenFrame_ = !evenFrame_;
      scanline_ = -1;
      ++frameIndex_;
    }
  }
}

unsigned Ppu::spriteZeroLimit() const {
  if (status_ & 0x40) return 0;
  for (unsigned i = 0; i < spriteCount_; ++i) {
    if (spriteIndices_[i] == 0) return i + 1;
  }
  return 0;
}

} // namespace nes
