import { strict as assert } from 'node:assert';
import { Nes } from '../../../core/nes/src/nes';
import type { WorkerRequest, WorkerResponse } from '../lib/workerProtocol';

let listener: (event: { data: WorkerRequest }) => void;
let resolveResponse: (response: WorkerResponse) => void;
Object.defineProperty(globalThis, 'self', { value: { location: { origin: 'http://localhost' } } });
Object.defineProperty(globalThis, 'addEventListener', {
  value: (type: string, callback: typeof listener) => {
    assert.equal(type, 'message');
    listener = callback;
  },
});
Object.defineProperty(globalThis, 'postMessage', {
  value: (response: WorkerResponse) => resolveResponse(response),
});

const originalExport = Nes.prototype.exportSave;
let exports = 0;
Nes.prototype.exportSave = function () {
  exports += 1;
  return originalExport.call(this);
};

function request(message: WorkerRequest): Promise<WorkerResponse> {
  return new Promise((resolve) => {
    resolveResponse = resolve;
    listener({ data: message });
  });
}

async function main(): Promise<void> {
  await import('../lib/nesWorker');
  listener({ data: { type: 'audio', enabled: false } });
  const rom = new Uint8Array(16 + 16384);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 1, 0, 2]);
  rom.set([0xee, 0x00, 0x60, 0x4c, 0x00, 0x80], 16);
  rom.set([0x00, 0x80], 16 + 0x3ffc);
  const loaded = await request({ type: 'load', core: 'js', rom: rom.buffer });
  assert.equal(loaded.type, 'loaded');
  assert.equal(exports, 1);
  exports = 0;
  listener({ data: { type: 'start' } });
  const tick = await request({ type: 'tick', advance: true, redraw: false, keyframe: false });
  assert.equal(tick.type, 'tick');
  if (tick.type !== 'tick') throw new Error('Expected tick response');
  assert.equal(tick.steps, 1);
  assert.equal(exports, 1, 'multiple writes in a tick must export once');
  assert.ok(tick.save && tick.save.length === 8192);
  const snapshot = await request({ type: 'snapshot' });
  assert.equal(snapshot.type, 'snapshot');
  if (snapshot.type !== 'snapshot') throw new Error('Expected snapshot response');
  assert.deepEqual(snapshot.save, tick.save);
  const disposed = await request({ type: 'dispose' });
  assert.equal(disposed.type, 'disposed');
  if (disposed.type !== 'disposed') throw new Error('Expected dispose response');
  assert.deepEqual(disposed.save, tick.save);
  console.log('Worker save coalescing and final snapshot passed.');
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
