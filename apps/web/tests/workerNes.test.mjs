import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { WorkerNes } from '../lib/workerNes.ts';

class FakeWorker {
  static instance;
  messages = [];
  terminated = false;
  constructor() { FakeWorker.instance = this; }
  postMessage(message) { this.messages.push(message); }
  terminate() { this.terminated = true; }
  respond(data) { this.onmessage({ data }); }
}

test('Worker autonomous latest-frame delivery, keyframe recovery, pause and disposal', async () => {
  const previous = { Worker: globalThis.Worker, raf: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame };
  let scheduled;
  globalThis.Worker = FakeWorker;
  globalThis.requestAnimationFrame = (callback) => { scheduled = callback; return 1; };
  globalThis.cancelAnimationFrame = () => { scheduled = null; };
  try {
    const nes = new WorkerNes('js');
    const worker = FakeWorker.instance;
    const loading = nes.loadRom(new ArrayBuffer(16));
    worker.respond({ type: 'loaded', ok: true, battery: false, save: null });
    assert.equal(await loading, true);
    const frames = [];
    const audio = [];
    nes.onFrame = (frame) => frames.push(frame);
    nes.onAudio = (frame) => audio.push(frame.samples.length);
    nes.start();
    assert.equal(worker.messages.filter((message) => message.type === 'tick').length, 0);
    scheduled();
    assert.equal(worker.messages.filter((message) => message.type === 'tick').length, 0);
    worker.respond({ type: 'tick', steps: 1, generation: 1, frame: { keyframe: true, rgba: new Uint8ClampedArray(256 * 240 * 4), tiles: [] }, audio: new Float32Array(735), save: null });
    scheduled();
    assert.equal(frames.length, 1);
    nes.requestKeyframe();
    nes.redraw();
    worker.respond({ type: 'tick', steps: 1, generation: 1, frame: { keyframe: true, rgba: new Uint8ClampedArray(256 * 240 * 4), tiles: [] }, audio: new Float32Array(735), save: null });
    assert.equal(frames.length, 1);
    assert.equal(worker.messages.at(-1).keyframe, true);
    const pixels = new Uint8ClampedArray(256 * 240 * 4);
    pixels[0] = 9;
    worker.respond({ type: 'tick', steps: 0, generation: 2, frame: { keyframe: true, rgba: pixels, tiles: [] }, audio: new Float32Array(0), save: null });
    scheduled();
    assert.equal(frames[1].rgba[0], 9);
    const tile = new Uint8ClampedArray(8 * 8 * 4);
    tile[0] = 7;
    worker.respond({ type: 'tick', steps: 1, generation: 2, frame: { keyframe: false, rgba: null, tiles: [{ x: 1, y: 0, rgba: tile }] }, audio: new Float32Array(0), save: new Uint8Array([5]) });
    scheduled();
    assert.equal(frames[2].rgba[32], 7);
    assert.equal(nes.exportSave()[0], 5);
    scheduled();
    nes.beginReset();
    nes.pause();
    nes.start();
    worker.respond({ type: 'tick', steps: 1, generation: 3, frame: null, audio: new Float32Array(735), save: new Uint8Array([8]) });
    assert.deepEqual(audio, [735, 735, 735]);
    assert.equal(nes.exportSave()[0], 5);
    const closing = nes.finish();
    worker.respond({ type: 'disposed', save: null });
    assert.equal(await closing, null);
    assert.equal(worker.terminated, true);
  } finally {
    globalThis.Worker = previous.Worker;
    globalThis.requestAnimationFrame = previous.raf;
    globalThis.cancelAnimationFrame = previous.cancel;
  }
});
