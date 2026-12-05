#ifndef NES_AUDIO_OUT_H
#define NES_AUDIO_OUT_H

#include <stdint.h>

#if defined(_WIN32)
#define NES_AUDIO_EXPORT __declspec(dllexport)
#else
#define NES_AUDIO_EXPORT __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
extern "C" {
#endif

/* Starts the platform PCM output at 44100 Hz mono. Safe to call twice. */
NES_AUDIO_EXPORT void nes_audio_start(void);
NES_AUDIO_EXPORT void nes_audio_stop(void);
/* paused must be 0 or 1. Pausing drops samples that have not been played. */
NES_AUDIO_EXPORT void nes_audio_set_paused(int32_t paused);
/* Copies as many samples as the ring can hold. Returns the number accepted. */
NES_AUDIO_EXPORT int32_t nes_audio_write(const float* samples, int32_t count);
NES_AUDIO_EXPORT int32_t nes_audio_queued(void);

#ifdef __cplusplus
}
#endif

#endif
