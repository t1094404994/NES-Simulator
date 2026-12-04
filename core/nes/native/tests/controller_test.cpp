#include "../src/controller.h"

#include <array>
#include <cassert>
#include <stdexcept>

int main() {
  nes::Controller controller;
  controller.setButton(nes::Button::A, true);
  controller.setButton(nes::Button::Start, true);
  controller.setButton(nes::Button::Right, true);
  controller.setStrobe(1);
  assert(controller.read() == 0x41);
  controller.setButton(nes::Button::A, false);
  assert(controller.read() == 0x40);
  controller.setButton(nes::Button::A, true);
  controller.setStrobe(0);
  controller.setButton(nes::Button::Start, false);

  const std::array<int, 8> expected{1, 0, 0, 1, 0, 0, 0, 1};
  for (const int bit : expected) {
    assert(controller.read() == 0x40 + bit);
  }
  assert(controller.read() == 0x40);

  controller.setStrobe(1);
  controller.setStrobe(0);
  assert(controller.read() == 0x41);
  controller.reset();
  controller.setStrobe(1);
  assert(controller.read() == 0x40);
  controller.setStrobe(0);
  assert(controller.read() == 0x40);

  bool rejected = false;
  try {
    controller.setButton(static_cast<nes::Button>(8), true);
  } catch (const std::out_of_range&) {
    rejected = true;
  }
  assert(rejected);
}
