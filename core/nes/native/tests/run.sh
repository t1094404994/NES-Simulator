#!/bin/sh
set -eu

dir="$(mktemp -d "${TMPDIR:-/tmp}/nes-native-test.XXXXXXXX")"
trap 'rm -f -- "$dir/mapper-16.nes" "$dir/mapper-23.nes" "$dir/mapper-25.nes" "$dir/mapper-69.nes" "$dir/controller-test" "$dir/cartridge-test" "$dir/cpu-test" "$dir/bus-test" "$dir/ppu-bus-test" "$dir/ppu-test" "$dir/apu-test" "$dir/rom-test" "$dir/game-test" "$dir/abi-game-test" "$dir/abi-game-test.o" "$dir/nesdev-test" "$dir/abi-test" "$dir/abi-test.o" "$dir/build/controller.o" "$dir/build/controller.d" "$dir/build/cartridge.o" "$dir/build/cartridge.d" "$dir/build/cpu.o" "$dir/build/cpu.d" "$dir/build/system_bus.o" "$dir/build/system_bus.d" "$dir/build/ppu_bus.o" "$dir/build/ppu_bus.d" "$dir/build/ppu.o" "$dir/build/ppu.d" "$dir/build/apu.o" "$dir/build/apu.d" "$dir/build/nes.o" "$dir/build/nes.d" "$dir/build/libnes-core.a"; if [ -d "$dir/build" ]; then rmdir "$dir/build"; fi; rmdir "$dir"' EXIT

"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/src/controller.cpp native/tests/controller_test.cpp -o "$dir/controller-test"
"$dir/controller-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/src/cartridge.cpp native/tests/cartridge_test.cpp -o "$dir/cartridge-test"
"$dir/cartridge-test"
"${CC:-cc}" -std=c11 -Wall -Wextra -Werror \
  -c native/tests/abi_test.c -o "$dir/abi-test.o"
make -C native BUILD_DIR="$dir/build"
"${CC:-cc}" -std=c11 -Wall -Wextra -Werror \
  -c native/tests/abi_game_test.c -o "$dir/abi-game-test.o"
"${CXX:-c++}" "$dir/abi-game-test.o" "$dir/build/libnes-core.a" -o "$dir/abi-game-test"
pnpm exec tsx native/tests/abi_game_test.ts "$dir/abi-game-test"
pnpm exec tsx native/tests/mapper_irq_differential.ts "$dir/abi-game-test" "$dir"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/apu_differential.cpp "$dir/build/libnes-core.a" -o "$dir/apu-test"
pnpm exec tsx native/tests/apu_differential.ts "$dir/apu-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/system_bus_test.cpp "$dir/build/libnes-core.a" -o "$dir/bus-test"
"$dir/bus-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/ppu_bus_test.cpp "$dir/build/libnes-core.a" -o "$dir/ppu-bus-test"
"$dir/ppu-bus-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/ppu_differential.cpp "$dir/build/libnes-core.a" -o "$dir/ppu-test"
pnpm exec tsx native/tests/ppu_differential.ts "$dir/ppu-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/game_frames.cpp "$dir/build/libnes-core.a" -o "$dir/game-test"
pnpm exec tsx native/tests/game_frames.ts "$dir/game-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/nesdev_test.cpp "$dir/build/libnes-core.a" -o "$dir/nesdev-test"
"$dir/nesdev-test" \
  ../../tests/nesdev/01-basics.nes ../../tests/nesdev/02-vbl_set_time.nes \
  ../../tests/nesdev/04-nmi_control.nes ../../tests/nesdev/05-nmi_timing.nes \
  ../../tests/nesdev/06-suppression.nes ../../tests/nesdev/07-nmi_on_timing.nes \
  ../../tests/nesdev/08-nmi_off_timing.nes ../../tests/nesdev/09-even_odd_frames.nes \
  ../../tests/nesdev/10-even_odd_timing.nes ../../tests/nesdev/10-branches.nes \
  ../../tests/nesdev/11-stack.nes ../../tests/nesdev/13-rts.nes \
  ../../tests/nesdev/14-rti.nes ../../tests/nesdev/15-brk.nes \
  ../../tests/nesdev/16-special.nes ../../tests/nesdev/official_only.nes \
  ../../tests/nesdev/instr_test-v5-all_instrs.nes
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/cpu_differential.cpp "$dir/build/libnes-core.a" -o "$dir/cpu-test"
pnpm exec tsx native/tests/cpu_differential.ts "$dir/cpu-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror \
  native/tests/rom_differential.cpp "$dir/build/libnes-core.a" -o "$dir/rom-test"
pnpm exec tsx native/tests/rom_differential.ts "$dir/rom-test"
"${CXX:-c++}" "$dir/abi-test.o" "$dir/build/libnes-core.a" -o "$dir/abi-test"
"$dir/abi-test"
echo "Native controller, cartridge and C ABI tests passed."
