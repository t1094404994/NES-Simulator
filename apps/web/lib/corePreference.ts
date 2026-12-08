export type CoreKind = 'js' | 'wasm';
export type ExecutionMode = 'main' | 'worker';

const CORE_STORAGE_KEY = 'nes-core';
const EXECUTION_STORAGE_KEY = 'nes-execution';

export function readExecutionMode(storage: Pick<Storage, 'getItem'>): ExecutionMode {
  return storage.getItem(EXECUTION_STORAGE_KEY) === 'worker' ? 'worker' : 'main';
}

export function writeExecutionMode(storage: Pick<Storage, 'setItem'>, value: ExecutionMode): void {
  storage.setItem(EXECUTION_STORAGE_KEY, value);
}

export function readCorePreference(storage: Pick<Storage, 'getItem'>, search: string): CoreKind {
  const query = new URLSearchParams(search).get('core');
  if (query === 'wasm' || query === 'js') return query;
  return storage.getItem(CORE_STORAGE_KEY) === 'wasm' ? 'wasm' : 'js';
}

export function writeCorePreference(
  storage: Pick<Storage, 'setItem'>,
  history: Pick<History, 'replaceState'>,
  href: string,
  value: CoreKind,
): void {
  storage.setItem(CORE_STORAGE_KEY, value);
  const url = new URL(href);
  if (url.searchParams.has('core')) {
    url.searchParams.delete('core');
    history.replaceState(null, '', url);
  }
}
