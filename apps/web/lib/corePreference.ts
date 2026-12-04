export type CoreKind = 'js' | 'wasm';

const CORE_STORAGE_KEY = 'nes-core';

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
