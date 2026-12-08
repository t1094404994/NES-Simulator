#include "../include/nes.h"

#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void emit_write(uint8_t* rom, size_t* pos, uint16_t address, uint8_t value) {
  rom[(*pos)++] = 0xa9; rom[(*pos)++] = value;
  rom[(*pos)++] = 0x8d; rom[(*pos)++] = (uint8_t)address;
  rom[(*pos)++] = (uint8_t)(address >> 8);
}

static void emit_pin(uint8_t* rom, size_t* pos, int scl, int sda) {
  emit_write(rom, pos, 0x600d, (uint8_t)((scl ? 0x20 : 0) | (sda ? 0x40 : 0)));
}

static void emit_byte(uint8_t* rom, size_t* pos, uint8_t value) {
  for (int bit = 7; bit >= 0; --bit) {
    emit_pin(rom, pos, 0, (value >> bit) & 1);
    emit_pin(rom, pos, 1, (value >> bit) & 1);
  }
  emit_pin(rom, pos, 0, 1);
  emit_pin(rom, pos, 1, 1);
  emit_pin(rom, pos, 0, 1);
}

static void test_eeprom_read(void) {
  uint8_t rom[16 + 2 * 16384] = {0};
  memcpy(rom, "NES\x1a", 4);
  rom[4] = 2; rom[6] = 2; rom[7] = 0x10;
  size_t pos = 16 + 16384;
  emit_write(rom, &pos, 0x0000, 0);
  emit_pin(rom, &pos, 1, 1); emit_pin(rom, &pos, 1, 0);
  emit_byte(rom, &pos, 0xa0); emit_byte(rom, &pos, 0x22);
  emit_pin(rom, &pos, 0, 1); emit_pin(rom, &pos, 1, 1); emit_pin(rom, &pos, 1, 0);
  emit_byte(rom, &pos, 0xa1);
  for (int bit = 0; bit < 8; ++bit) {
    emit_pin(rom, &pos, 0, 1); emit_pin(rom, &pos, 1, 1);
    rom[pos++] = 0xad; rom[pos++] = 0x0d; rom[pos++] = 0x60;
    for (int shift = 0; shift < 5; ++shift) rom[pos++] = 0x4a;
    rom[pos++] = 0x26; rom[pos++] = 0x00;
    emit_pin(rom, &pos, 0, 1);
  }
  emit_pin(rom, &pos, 1, 1); emit_pin(rom, &pos, 0, 1);
  emit_pin(rom, &pos, 0, 0); emit_pin(rom, &pos, 1, 0); emit_pin(rom, &pos, 1, 1);
  emit_write(rom, &pos, 0x2006, 0x3f); emit_write(rom, &pos, 0x2006, 0);
  rom[pos++] = 0xa5; rom[pos++] = 0x00;
  rom[pos++] = 0x8d; rom[pos++] = 0x07; rom[pos++] = 0x20;
  const uint16_t loop = (uint16_t)(0xc000 + pos - (16 + 16384));
  rom[pos++] = 0x4c; rom[pos++] = (uint8_t)loop; rom[pos++] = (uint8_t)(loop >> 8);
  assert(pos < sizeof(rom) - 6);
  rom[sizeof(rom) - 4] = 0; rom[sizeof(rom) - 3] = 0xc0;
  uint8_t save[256] = {0}, copy[256] = {0};
  save[0x22] = 0x16;
  nes_handle* nes = nes_create();
  assert(nes != NULL && nes_load_rom(nes, rom, sizeof(rom)) == NES_OK);
  assert(nes_import_save(nes, save, sizeof(save)) == NES_OK);
  int32_t dirty = -1;
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  assert(nes_step_frame(nes) == NES_OK);
  const uint8_t* pixels = NULL;
  size_t size = 0;
  assert(nes_get_frame(nes, &pixels, &size) == NES_OK && size == 256 * 240 * 4);
  assert(pixels[size - 4] == 216 && pixels[size - 3] == 40 && pixels[size - 2] == 0);
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  assert(nes_export_save(nes, copy, sizeof(copy)) == NES_OK && memcmp(save, copy, sizeof(save)) == 0);
  nes_destroy(nes);
}

static void test_real_battery(const char* path) {
  FILE* file = fopen(path, "rb");
  assert(file != NULL && fseek(file, 0, SEEK_END) == 0);
  const long length = ftell(file);
  assert(length > 0);
  rewind(file);
  uint8_t* rom = malloc((size_t)length);
  assert(rom != NULL && fread(rom, 1, (size_t)length, file) == (size_t)length);
  assert(fclose(file) == 0);
  nes_handle* nes = nes_create();
  assert(nes != NULL && nes_load_rom(nes, rom, (size_t)length) == NES_OK);
  size_t size = 0;
  assert(nes_get_save_size(nes, &size) == NES_OK && size == 8192);
  uint8_t* save = malloc(size);
  uint8_t* copy = malloc(size);
  assert(save != NULL && copy != NULL);
  for (size_t i = 0; i < size; ++i) save[i] = (uint8_t)(i * 13);
  assert(nes_import_save(nes, save, size) == NES_OK);
  int32_t dirty = -1;
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  for (int frame = 0; frame < 5; ++frame) assert(nes_step_frame(nes) == NES_OK);
  assert(nes_export_save(nes, save, size) == NES_OK);
  nes_destroy(nes);
  nes = nes_create();
  assert(nes != NULL && nes_load_rom(nes, rom, (size_t)length) == NES_OK);
  assert(nes_import_save(nes, save, size) == NES_OK);
  assert(nes_export_save(nes, copy, size) == NES_OK && memcmp(save, copy, size) == 0);
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  assert(nes_step_frame(nes) == NES_OK);
  nes_destroy(nes);
  free(save); free(copy); free(rom);
}

static void test_dirty_protection(void) {
  uint8_t rom[16 + 2 * 16384] = {0};
  memcpy(rom, "NES\x1a", 4);
  rom[4] = 2; rom[6] = 0x42;
  size_t pos = 16;
  emit_write(rom, &pos, 0xa001, 0x80);
  emit_write(rom, &pos, 0x6000, 0x5a);
  emit_write(rom, &pos, 0xa001, 0xc0);
  emit_write(rom, &pos, 0x6000, 0xff);
  emit_write(rom, &pos, 0xa001, 0);
  emit_write(rom, &pos, 0x6000, 0xee);
  const uint16_t loop = (uint16_t)(0x8000 + pos - 16);
  rom[pos++] = 0x4c; rom[pos++] = (uint8_t)loop; rom[pos++] = (uint8_t)(loop >> 8);
  rom[sizeof(rom) - 4] = 0; rom[sizeof(rom) - 3] = 0x80;
  nes_handle* nes = nes_create();
  assert(nes != NULL && nes_load_rom(nes, rom, sizeof(rom)) == NES_OK);
  int32_t dirty = -1;
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  assert(nes_step_frame(nes) == NES_OK);
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 1);
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  uint8_t save[8192] = {0};
  assert(nes_export_save(nes, save, sizeof(save)) == NES_OK && save[0] == 0x5a);
  assert(nes_step_frame(nes) == NES_OK);
  assert(nes_take_save_dirty(nes, &dirty) == NES_OK && dirty == 0);
  nes_destroy(nes);
}

static void test_partial_batch_failure(void) {
  uint8_t rom[16 + 32768] = {0};
  memcpy(rom, "NES\x1a", 4);
  rom[4] = 2;
  rom[6] = 0x10;
  size_t pos = 16 + 16384;
  const uint8_t wait[] = {0xad, 0x02, 0x20, 0x10, 0xfb};
  memcpy(rom + pos, wait, sizeof(wait));
  pos += sizeof(wait);
  for (int i = 0; i < 5; ++i) emit_write(rom, &pos, 0x8000, 0);
  const uint8_t bits[] = {0, 1, 1, 1, 0};
  for (int i = 0; i < 5; ++i) emit_write(rom, &pos, 0xe000, bits[i]);
  rom[sizeof(rom) - 4] = 0;
  rom[sizeof(rom) - 3] = 0xc0;
  nes_handle* nes = nes_create();
  assert(nes != NULL && nes_load_rom(nes, rom, sizeof(rom)) == NES_OK);
  float audio[2 * 735];
  uint32_t completed = 0;
  assert(nes_step_frames(nes, 2, audio, 2 * 735, &completed) == NES_INTERNAL_ERROR);
  assert(completed == 1);
  assert(strstr(nes_last_error(nes), "invalid cartridge PRG bank") != NULL);
  nes_destroy(nes);
}

int main(void) {
  test_partial_batch_failure();
  nes_handle* nes = nes_create();
  assert(nes != NULL);
  assert(nes_set_button(nes, 1, NES_BUTTON_A, 1) == NES_OK);
  assert(nes_set_button(nes, 2, NES_BUTTON_RIGHT, 0) == NES_OK);
  assert(nes_set_button(NULL, 1, NES_BUTTON_A, 1) == NES_INVALID_ARGUMENT);
  assert(nes_set_button(nes, 0, NES_BUTTON_A, 1) == NES_INVALID_ARGUMENT);
  assert(nes_set_button(nes, 1, 8, 1) == NES_INVALID_ARGUMENT);
  assert(nes_set_button(nes, 1, NES_BUTTON_A, 2) == NES_INVALID_ARGUMENT);
  assert(nes_load_rom(nes, NULL, 0) == NES_INVALID_ARGUMENT);
  size_t save_size = 123;
  assert(nes_get_save_size(nes, &save_size) == NES_NO_ROM);
  assert(save_size == 123);

  FILE* file = fopen("../../source/SuperMarioBros.nes", "rb");
  assert(file != NULL);
  assert(fseek(file, 0, SEEK_END) == 0);
  long length = ftell(file);
  assert(length > 0);
  rewind(file);
  uint8_t* bytes = malloc((size_t)length);
  assert(bytes != NULL);
  assert(fread(bytes, 1, (size_t)length, file) == (size_t)length);
  assert(fclose(file) == 0);
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_get_save_size(nes, &save_size) == NES_NO_BATTERY);

  nes_handle* batch = nes_create();
  assert(batch != NULL && nes_load_rom(batch, bytes, (size_t)length) == NES_OK);
  float batch_audio[4 * 735];
  uint32_t completed = 123;
  assert(nes_step_frames(batch, 0, batch_audio, 4 * 735, &completed) == NES_INVALID_ARGUMENT);
  assert(nes_step_frames(batch, 17, batch_audio, 4 * 735, &completed) == NES_INVALID_ARGUMENT);
  assert(nes_step_frames(batch, 4, batch_audio, 4 * 735 - 1, &completed) == NES_BUFFER_TOO_SMALL);
  assert(completed == 123);
  assert(nes_step_frames(batch, 4, batch_audio, 4 * 735, &completed) == NES_OK && completed == 4);
  for (int i = 0; i < 4; ++i) {
    const float* samples = NULL;
    size_t count = 0;
    uint32_t rate = 0;
    assert(nes_step_frame(nes) == NES_OK);
    assert(nes_get_audio(nes, &samples, &count, &rate) == NES_OK && count == 735 && rate == 44100);
    assert(memcmp(samples, batch_audio + i * 735, count * sizeof(float)) == 0);
  }
  const uint8_t* single_frame = NULL;
  const uint8_t* batch_frame = NULL;
  size_t single_size = 0, batch_size = 0;
  assert(nes_get_frame(nes, &single_frame, &single_size) == NES_OK);
  assert(nes_get_frame(batch, &batch_frame, &batch_size) == NES_OK);
  assert(single_size == batch_size && memcmp(single_frame, batch_frame, single_size) == 0);
  nes_destroy(batch);

  bytes[6] |= 0x02;
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_get_save_size(nes, &save_size) == NES_OK);
  assert(save_size == 8192);
  uint8_t* save = malloc(save_size);
  uint8_t* copy = malloc(save_size);
  assert(save != NULL && copy != NULL);
  for (size_t i = 0; i < save_size; ++i) {
    save[i] = (uint8_t)(i * 13);
  }
  assert(nes_import_save(nes, save, save_size) == NES_OK);
  assert(nes_import_save(nes, save, save_size - 1) == NES_INVALID_SAVE_SIZE);
  memset(copy, 0, save_size);
  assert(nes_export_save(nes, copy, save_size - 1) == NES_BUFFER_TOO_SMALL);
  assert(copy[1] == 0);
  assert(nes_export_save(nes, copy, save_size) == NES_OK);
  assert(memcmp(save, copy, save_size) == 0);

  bytes[6] = (uint8_t)((bytes[6] & 0x0f) | 0x10);
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_import_save(nes, save, save_size) == NES_OK);
  bytes[6] = (uint8_t)((bytes[6] & 0x0f) | 0x50);
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_UNSUPPORTED_ROM);
  memset(copy, 0, save_size);
  assert(nes_export_save(nes, copy, save_size) == NES_OK);
  assert(memcmp(save, copy, save_size) == 0);
  bytes[6] = (uint8_t)((bytes[6] & 0x0f) | 0x40);
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_import_save(nes, save, save_size) == NES_OK);
  memset(copy, 0, save_size);
  assert(nes_export_save(nes, copy, save_size) == NES_OK);
  assert(memcmp(save, copy, save_size) == 0);
  bytes[6] = 0x02;
  bytes[7] = 0x10;
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_get_save_size(nes, &save_size) == NES_OK && save_size == 256);
  assert(nes_import_save(nes, save, save_size) == NES_OK);
  assert(nes_import_save(nes, save, save_size - 1) == NES_INVALID_SAVE_SIZE);
  memset(copy, 0, save_size);
  assert(nes_export_save(nes, copy, save_size) == NES_OK);
  assert(memcmp(save, copy, save_size) == 0);
  bytes[6] = 0x52;
  bytes[7] = 0x40;
  assert(nes_load_rom(nes, bytes, (size_t)length) == NES_OK);
  assert(nes_get_save_size(nes, &save_size) == NES_OK && save_size == 8192);
  assert(nes_import_save(nes, save, save_size) == NES_OK);
  memset(copy, 0, save_size);
  assert(nes_export_save(nes, copy, save_size) == NES_OK);
  assert(memcmp(save, copy, save_size) == 0);
  free(save);
  free(copy);
  free(bytes);
  nes_destroy(nes);
  nes_destroy(NULL);
  test_dirty_protection();
  test_eeprom_read();
  test_real_battery("../../source/Final Fantasy III (J) [!].nes");
  test_real_battery("../../source/dq-cn.nes");
  test_real_battery("../../source/ff3-cn.nes");
}
