import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readCorePreference, writeCorePreference, readExecutionMode, writeExecutionMode } from '../lib/corePreference.ts';

test('explicit query overrides saved core and default is JS', () => {
  const storage = { getItem: () => 'wasm' };
  assert.equal(readCorePreference(storage, '?core=js'), 'js');
  assert.equal(readCorePreference(storage, ''), 'wasm');
  assert.equal(readCorePreference({ getItem: () => null }, '?core=wasm'), 'wasm');
  assert.equal(readCorePreference({ getItem: () => null }, ''), 'js');
});

test('saving removes a query override but preserves other URL parameters and fragment', () => {
  const writes = [];
  writeCorePreference(
    { setItem: (key, value) => writes.push([key, value]) },
    { replaceState: (value, _, url) => writes.push([value, String(url)]) },
    'https://example.test/play?core=wasm&other=1#screen',
    'js',
  );
  assert.deepEqual(writes, [
    ['nes-core', 'js'],
    [null, 'https://example.test/play?other=1#screen'],
  ]);
});

test('storage errors are surfaced without changing history', () => {
  assert.throws(() => writeCorePreference(
    { setItem: () => { throw new Error('storage unavailable'); } },
    { replaceState: () => assert.fail('history must not change') },
    'https://example.test/play?core=wasm',
    'js',
  ), /storage unavailable/);
});

test('execution mode defaults to main and persists worker choice', () => {
  assert.equal(readExecutionMode({ getItem: () => null }), 'main');
  assert.equal(readExecutionMode({ getItem: () => 'worker' }), 'worker');
  const writes = [];
  writeExecutionMode({ setItem: (key, value) => writes.push([key, value]) }, 'worker');
  assert.deepEqual(writes, [['nes-execution', 'worker']]);
});
