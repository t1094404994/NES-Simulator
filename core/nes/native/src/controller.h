#pragma once

#include <array>
#include <cstdint>

namespace nes {

enum class Button : std::uint8_t {
  A, B, Select, Start, Up, Down, Left, Right
};

class Controller {
public:
  void reset();
  void setButton(Button button, bool pressed);
  void setStrobe(std::uint8_t value);
  std::uint8_t read();

private:
  void latch();

  bool strobe_ = false;
  std::uint8_t latched_ = 0;
  std::array<bool, 8> buttons_{};
};

} // namespace nes
