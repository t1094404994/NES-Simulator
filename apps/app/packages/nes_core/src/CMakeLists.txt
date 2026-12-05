cmake_minimum_required(VERSION 3.10)

project(nes_core_library VERSION 0.0.1 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(NES_NATIVE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../../../core/nes/native")

add_library(nes_core SHARED
  "${NES_NATIVE_DIR}/src/controller.cpp"
  "${NES_NATIVE_DIR}/src/cartridge.cpp"
  "${NES_NATIVE_DIR}/src/cpu.cpp"
  "${NES_NATIVE_DIR}/src/system_bus.cpp"
  "${NES_NATIVE_DIR}/src/ppu_bus.cpp"
  "${NES_NATIVE_DIR}/src/ppu.cpp"
  "${NES_NATIVE_DIR}/src/apu.cpp"
  "${NES_NATIVE_DIR}/src/nes.cpp"
)

target_include_directories(nes_core PRIVATE
  "${NES_NATIVE_DIR}/include"
  "${NES_NATIVE_DIR}/src"
  "${CMAKE_CURRENT_SOURCE_DIR}"
)

target_compile_options(nes_core PRIVATE -fexceptions -frtti -Wall -Wextra)

set_target_properties(nes_core PROPERTIES
  OUTPUT_NAME "nes_core"
)

target_compile_definitions(nes_core PUBLIC DART_SHARED_LIB)

if(ANDROID)
  target_sources(nes_core PRIVATE audio_android.cpp)
  target_link_libraries(nes_core PRIVATE log)
  target_link_options(nes_core PRIVATE "-Wl,-z,max-page-size=16384")
else()
  target_sources(nes_core PRIVATE audio_stub.cpp)
endif()
