const DB_NAME = 'nes-saves';
const STORE = 'battery';
const STATE_STORE = 'state';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function readBattery(key: string): Promise<Uint8Array | null> {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => {
      const value = request.result;
      if (value instanceof Uint8Array) {
        resolve(value);
        return;
      }
      if (value instanceof ArrayBuffer) {
        resolve(new Uint8Array(value));
        return;
      }
      if (ArrayBuffer.isView(value)) {
        resolve(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
        return;
      }
      resolve(null);
    };
    request.onerror = () => reject(request.error);
  }));
}

export function writeBattery(key: string, bytes: Uint8Array): Promise<void> {
  const copy = bytes.slice();
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(copy, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function stateKey(romKey: string, slot: number): string {
  return `${romKey}:${slot}`;
}

export function readState(romKey: string, slot: number): Promise<Uint8Array | null> {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const request = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(stateKey(romKey, slot));
    request.onsuccess = () => {
      const value = request.result;
      if (value instanceof Uint8Array) resolve(value);
      else if (value instanceof ArrayBuffer) resolve(new Uint8Array(value));
      else if (ArrayBuffer.isView(value)) resolve(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      else resolve(null);
    };
    request.onerror = () => reject(request.error);
  }));
}

export function writeState(romKey: string, slot: number, bytes: Uint8Array): Promise<void> {
  const copy = bytes.slice();
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STATE_STORE, 'readwrite');
    tx.objectStore(STATE_STORE).put(copy, stateKey(romKey, slot));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

export function deleteBattery(key: string): Promise<void> {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}
