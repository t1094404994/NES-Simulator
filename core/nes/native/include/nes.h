#ifndef NES_NATIVE_H
#define NES_NATIVE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct nes_handle nes_handle;

typedef enum nes_status {
  NES_OK = 0,
  NES_INVALID_ARGUMENT = 1,
  NES_INVALID_ROM = 2,
  NES_UNSUPPORTED_ROM = 3,
  NES_NO_ROM = 4,
  NES_NO_BATTERY = 5,
  NES_BUFFER_TOO_SMALL = 6,
  NES_INVALID_SAVE_SIZE = 7,
  NES_NO_FRAME = 8,
  NES_INTERNAL_ERROR = 9,
  NES_OUT_OF_MEMORY = 10,
  NES_INVALID_STATE = 11
} nes_status;

typedef enum nes_button {
  NES_BUTTON_A = 0,
  NES_BUTTON_B,
  NES_BUTTON_SELECT,
  NES_BUTTON_START,
  NES_BUTTON_UP,
  NES_BUTTON_DOWN,
  NES_BUTTON_LEFT,
  NES_BUTTON_RIGHT
} nes_button;

/* The caller owns the returned handle. NULL means allocation failed. */
nes_handle* nes_create(void);
/* NULL is accepted. Do not use the handle after destruction. */
void nes_destroy(nes_handle* handle);

/*
 * Copies an iNES cartridge of a supported mapper into the handle. Failed loads leave the
 * previous cartridge and controller state unchanged.
 * The caller retains ownership of data and may release it on return.
 */
nes_status nes_load_rom(nes_handle* handle, const uint8_t* data, size_t size);

/* player is 1 or 2; pressed must be 0 or 1. */
nes_status nes_set_button(nes_handle* handle, int32_t player,
                          int32_t button, int32_t pressed);
nes_status nes_set_audio_enabled(nes_handle* handle, int32_t enabled);

/*
 * Executes one frame. A successful step provides a 256x240 RGBA frame and
 * 735 mono float samples at 44100 Hz. Returned buffers are owned by the handle
 * and remain valid until the next step attempt, successful ROM load, or destruction.
 * The host is responsible for timing, presentation and audio playback.
 */
nes_status nes_step_frame(nes_handle* handle);
nes_status nes_step_frame_no_video(nes_handle* handle);
/*
 * Experimental: advances a frame and produces audio without writing pixels.
 * nes_get_frame returns NES_NO_FRAME until a subsequent normal frame is stepped.
 */
nes_status nes_step_frame_no_video(nes_handle* handle);
/*
 * Executes 1..16 frames without accepting input between frames. Audio receives
 * 735 samples per completed frame, in order. Capacity is measured in samples
 * and must cover all requested frames before execution starts. On execution
 * failure, completed reports the number of frames whose audio was written.
 * The final frame remains available through nes_get_frame on success.
 * Battery dirty state is accumulated until nes_take_save_dirty is called.
 */
nes_status nes_step_frames(nes_handle* handle, uint32_t count, float* audio,
                           size_t capacity, uint32_t* completed);
nes_status nes_step_frames_no_video(nes_handle* handle, uint32_t count, float* audio,
                                    size_t capacity, uint32_t* completed);
nes_status nes_get_frame(nes_handle* handle, const uint8_t** data, size_t* size);
nes_status nes_get_audio(nes_handle* handle, const float** samples, size_t* count,
                         uint32_t* sample_rate);
/* Diagnostic for NES_INTERNAL_ERROR; owned by the handle until its next step. */
const char* nes_last_error(const nes_handle* handle);

/*
 * Battery saves use raw cartridge RAM or EEPROM bytes. The size is cartridge-specific.
 * The caller owns all buffers. Import requires the exact size; export requires
 * at least that much space. No output is written on failure.
 */
nes_status nes_get_save_size(nes_handle* handle, size_t* size);
nes_status nes_export_save(nes_handle* handle, uint8_t* data, size_t capacity);
nes_status nes_import_save(nes_handle* handle, const uint8_t* data, size_t size);
/* Reports and clears whether battery RAM changed since the last poll or load. */
nes_status nes_take_save_dirty(nes_handle* handle, int32_t* dirty);

/*
 * Machine state is the shared functional model, not a dump of native structs.
 * Export after a completed frame. Import requires the same ROM image that was loaded.
 */
nes_status nes_get_state_size(nes_handle* handle, size_t* size);
nes_status nes_export_state(nes_handle* handle, uint8_t* data, size_t capacity);
nes_status nes_import_state(nes_handle* handle, const uint8_t* data, size_t size);

/* Packed Game Genie image: repeating 5 bytes of address lo, address hi, value, compare, hasCompare. At most 8. */
nes_status nes_set_cheats(nes_handle* handle, const uint8_t* data, size_t size);

/* Calls using the same handle must be serialized by the caller. */

#ifdef __cplusplus
}
#endif

#endif
