import { strict as assert } from 'node:assert';
import { WasmNes, type WasmModule } from '../../src/wasm';

const heap = new ArrayBuffer(256 * 1024);
let next = 16;
let fail = false;
let dirty = false;
const module: WasmModule = {
  HEAPU8: new Uint8Array(heap),
  HEAPU32: new Uint32Array(heap),
  HEAPF32: new Float32Array(heap),
  UTF8ToString: () => 'batch failure',
  _malloc: (size) => { const result = next; next += (size + 3) & ~3; return result; },
  _free: () => {},
  _nes_create: () => 1,
  _nes_destroy: () => {},
  _nes_load_rom: () => 0,
  _nes_set_button: () => 0,
  _nes_step_frame: () => 0,
  _nes_step_frames: (_handle, count, audio, _capacity, completed) => {
    const done = fail ? 1 : count;
    module.HEAPU32[completed >>> 2] = done;
    for (let frame = 0; frame < done; frame += 1) {
      module.HEAPF32.fill(frame + 1, (audio >>> 2) + frame * 735, (audio >>> 2) + (frame + 1) * 735);
    }
    dirty = true;
    return fail ? 9 : 0;
  },
  _nes_get_frame: () => 0,
  _nes_get_audio: () => 0,
  _nes_last_error: () => 1,
  _nes_get_save_size: (_handle, size) => { module.HEAPU32[size >>> 2] = 8192; return 0; },
  _nes_export_save: () => 0,
  _nes_import_save: () => 0,
  _nes_take_save_dirty: (_handle, pointer) => { module.HEAPU32[pointer >>> 2] = dirty ? 1 : 0; dirty = false; return 0; },
};

const nes = new WasmNes(module);
assert.equal(nes.loadRom(new ArrayBuffer(0)), true);
const audio: number[] = [];
let saves = 0;
nes.onAudio = (frame) => {
  assert.equal(frame.sampleRate, 44100);
  assert.equal(frame.samples.length, 735);
  audio.push(frame.samples[0]);
};
nes.onSaveDirty = () => { saves += 1; };
assert.equal(nes.stepBatch(2), 2);
assert.deepEqual(audio, [1, 2]);
assert.equal(saves, 1);
fail = true;
assert.throws(() => nes.stepBatch(2), /batch failure/);
assert.deepEqual(audio, [1, 2, 1]);
assert.equal(saves, 2);
assert.throws(() => nes.stepBatch(17), RangeError);
nes.dispose();
console.log('WASM batch wrapper audio, save and partial failure tests passed.');
