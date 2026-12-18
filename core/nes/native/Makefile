CXX ?= c++
AR ?= ar
BUILD_DIR ?= build
CXXFLAGS ?= -O2
CXXFLAGS += -std=c++17 -Wall -Wextra -Werror -fPIC -MMD -MP
OBJECTS := $(BUILD_DIR)/controller.o $(BUILD_DIR)/cartridge.o $(BUILD_DIR)/cpu.o $(BUILD_DIR)/system_bus.o $(BUILD_DIR)/ppu_bus.o $(BUILD_DIR)/ppu.o $(BUILD_DIR)/apu.o $(BUILD_DIR)/nes.o

.PHONY: all wasm
all: $(BUILD_DIR)/libnes-core.a

WASM_DIR ?= ../../../apps/web/public/nes
WASM_FLAGS := -O3 -flto -std=c++17 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
  -s ALLOW_MEMORY_GROWTH=1 \
  -s 'EXPORTED_FUNCTIONS=["_malloc","_free","_nes_create","_nes_destroy","_nes_load_rom","_nes_set_button","_nes_set_audio_enabled","_nes_step_frame","_nes_step_frame_no_video","_nes_step_frames","_nes_step_frames_no_video","_nes_get_frame","_nes_get_audio","_nes_last_error","_nes_get_save_size","_nes_export_save","_nes_import_save","_nes_take_save_dirty","_nes_get_state_size","_nes_export_state","_nes_import_state","_nes_set_cheats"]' \
  -s 'EXPORTED_RUNTIME_METHODS=["UTF8ToString","HEAPU8","HEAPU32","HEAPF32"]'
wasm:
	mkdir -p $(WASM_DIR)
	em++ $(WASM_FLAGS) -fexceptions -s DISABLE_EXCEPTION_CATCHING=0 src/*.cpp -o $(WASM_DIR)/nes-core.mjs
	em++ $(WASM_FLAGS) -fwasm-exceptions src/*.cpp -o $(WASM_DIR)/nes-core-eh.mjs

$(BUILD_DIR)/libnes-core.a: $(OBJECTS)
	$(AR) rcs $@ $^

$(BUILD_DIR)/%.o: src/%.cpp
	mkdir -p $(BUILD_DIR)
	$(CXX) $(CPPFLAGS) $(CXXFLAGS) -c $< -o $@

-include $(OBJECTS:.o=.d)
