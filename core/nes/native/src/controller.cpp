#include "controller.h"

#include <cstddef>
#include <stdexcept>

namespace nes {

void Controller::reset() {
  strobe_ = false;
  latched_ = 0;
  buttons_.fill(false);
}

std::uint8_t Controller::buttonBits() const {
  std::uint8_t bits = 0;
  for (std::size_t i = 0; i < buttons_.size(); ++i) {
    if (buttons_[i]) bits = static_cast<std::uint8_t>(bits | (1u << i));
  }
  return bits;
}

void Controller::applyButtons(std::uint8_t bits, bool strobe) {
  for (std::size_t i = 0; i < buttons_.size(); ++i) buttons_[i] = (bits & (1u << i)) != 0;
  strobe_ = strobe;
  latch();
}

void Controller::setButton(Button button, bool pressed) {
  const auto index = static_cast<std::size_t>(button);
  if (index >= buttons_.size()) {
    throw std::out_of_range("invalid NES button");
  }
  buttons_[index] = pressed;
}

void Controller::setStrobe(std::uint8_t value) {
  const bool previous = strobe_;
  strobe_ = (value & 1) != 0;
  if (strobe_ || previous) {
    latch();
  }
}

void Controller::latch() {
  latched_ = 0;
  for (std::size_t i = 0; i < buttons_.size(); ++i) {
    if (buttons_[i]) {
      latched_ |= static_cast<std::uint8_t>(1u << i);
    }
  }
}

std::uint8_t Controller::read() {
  if (strobe_) {
    return static_cast<std::uint8_t>(0x40 | (buttons_[0] ? 1 : 0));
  }
  const auto result = static_cast<std::uint8_t>(0x40 | (latched_ & 1));
  latched_ >>= 1;
  return result;
}

} // namespace nes
