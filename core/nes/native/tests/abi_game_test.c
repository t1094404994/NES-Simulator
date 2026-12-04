#include "../include/nes.h"

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int run(const char* path, int index) {
  FILE* file = fopen(path, "rb");
  if (!file || fseek(file, 0, SEEK_END) != 0) {
    fprintf(stderr, "Cannot open ROM: %s\n", path);
    if (file) fclose(file);
    return 1;
  }
  const long length = ftell(file);
  if (length <= 0) { fclose(file); return 1; }
  rewind(file);
  uint8_t* rom = malloc((size_t)length);
  if (!rom) { fclose(file); return 1; }
  const size_t read = fread(rom, 1, (size_t)length, file);
  fclose(file);
  if (read != (size_t)length) { free(rom); return 1; }
  nes_handle* nes = nes_create();
  if (!nes) { free(rom); return 1; }
  const nes_status load = nes_load_rom(nes, rom, (size_t)length);
  free(rom);
  if (load != NES_OK) {
    fprintf(stderr, "Cannot load ROM: %s (status %d)\n", path, load);
    nes_destroy(nes);
    return 1;
  }
  const uint8_t* pixels = NULL;
  size_t pixelSize = 0;
  if (nes_get_frame(nes, &pixels, &pixelSize) != NES_NO_FRAME) { nes_destroy(nes); return 1; }
  for (int frame = 0; frame < 180; ++frame) {
    if (frame == 5 && nes_set_button(nes, 1, NES_BUTTON_START, 1) != NES_OK) { nes_destroy(nes); return 1; }
    if (frame == 7 && nes_set_button(nes, 1, NES_BUTTON_START, 0) != NES_OK) { nes_destroy(nes); return 1; }
    if (frame == 12 && nes_set_button(nes, 1, NES_BUTTON_A, 1) != NES_OK) { nes_destroy(nes); return 1; }
    if (frame == 16 && nes_set_button(nes, 1, NES_BUTTON_A, 0) != NES_OK) { nes_destroy(nes); return 1; }
    if (nes_step_frame(nes) != NES_OK) {
      fprintf(stderr, "Frame failed for %s: %s\n", path, nes_last_error(nes));
      nes_destroy(nes);
      return 1;
    }
    const float* audio = NULL;
    size_t count = 0;
    uint32_t rate = 0;
    if (nes_get_frame(nes, &pixels, &pixelSize) != NES_OK || pixelSize != 256 * 240 * 4 ||
        nes_get_audio(nes, &audio, &count, &rate) != NES_OK || count != 735 || rate != 44100) {
      nes_destroy(nes);
      return 1;
    }
    uint32_t frameHash = 2166136261u;
    for (size_t j = 0; j < pixelSize; ++j) frameHash = (frameHash ^ pixels[j]) * 16777619u;
    uint32_t audioHash = 2166136261u;
    for (size_t j = 0; j < count; ++j) {
      uint32_t bits;
      memcpy(&bits, &audio[j], sizeof(bits));
      audioHash = (audioHash ^ bits) * 16777619u;
    }
    printf("%d,%d,%u,%u\n", index, frame, frameHash, audioHash);
  }
  nes_destroy(nes);
  return 0;
}

int main(int argc, char** argv) {
  if (argc < 2) return 2;
  for (int i = 1; i < argc; ++i) {
    if (run(argv[i], i - 1)) return 1;
  }
  return 0;
}
