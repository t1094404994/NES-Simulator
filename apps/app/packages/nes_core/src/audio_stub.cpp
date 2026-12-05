#include "audio_out.h"

#include <atomic>

namespace {
std::atomic<int32_t> g_queued{0};
std::atomic<int32_t> g_paused{0};
}

extern "C" {

void nes_audio_start(void) {}

void nes_audio_stop(void) { g_queued.store(0); }

void nes_audio_set_paused(int32_t paused) {
  g_paused.store(paused ? 1 : 0);
  if (paused) {
    g_queued.store(0);
  }
}

int32_t nes_audio_write(const float* samples, int32_t count) {
  if (samples == nullptr || count <= 0 || g_paused.load() != 0) {
    return 0;
  }
  g_queued.store(count);
  return count;
}

int32_t nes_audio_queued(void) { return g_queued.load(); }

}
