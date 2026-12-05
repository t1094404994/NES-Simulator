#include "nes.h"
#include "audio_out.h"

extern "C" __attribute__((used, visibility("default"))) const void* nes_core_keep_symbols[] = {
    reinterpret_cast<const void*>(nes_create),
    reinterpret_cast<const void*>(nes_destroy),
    reinterpret_cast<const void*>(nes_load_rom),
    reinterpret_cast<const void*>(nes_set_button),
    reinterpret_cast<const void*>(nes_step_frame),
    reinterpret_cast<const void*>(nes_get_frame),
    reinterpret_cast<const void*>(nes_get_audio),
    reinterpret_cast<const void*>(nes_last_error),
    reinterpret_cast<const void*>(nes_get_save_size),
    reinterpret_cast<const void*>(nes_export_save),
    reinterpret_cast<const void*>(nes_import_save),
    reinterpret_cast<const void*>(nes_take_save_dirty),
    reinterpret_cast<const void*>(nes_audio_start),
    reinterpret_cast<const void*>(nes_audio_stop),
    reinterpret_cast<const void*>(nes_audio_set_paused),
    reinterpret_cast<const void*>(nes_audio_write),
    reinterpret_cast<const void*>(nes_audio_queued),
};
