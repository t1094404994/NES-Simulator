import type { NesButton, NesFrameTile, NesPlayer, PrgCheat } from 'nes-simulator';

export type WorkerRequest =
  | { type: 'load'; rom: ArrayBuffer; core: 'js' | 'wasm' }
  | { type: 'tick'; advance: boolean; redraw: boolean; keyframe: boolean; generation?: number }
  | { type: 'button'; player: NesPlayer; button: NesButton; pressed: boolean }
  | { type: 'audio'; enabled: boolean }
  | { type: 'speed'; speed: number }
  | { type: 'start'; generation?: number }
  | { type: 'pause' | 'snapshot' | 'dispose' }
  | { type: 'import'; bytes: Uint8Array }
  | { type: 'exportState' }
  | { type: 'importState'; bytes: Uint8Array }
  | { type: 'setCheats'; cheats: PrgCheat[] };

export type WorkerFrame = {
  keyframe: boolean;
  rgba: Uint8ClampedArray | null;
  tiles: NesFrameTile[];
};

export type WorkerResponse =
  | { type: 'loaded'; ok: boolean; battery: boolean; save: Uint8Array | null }
  | { type: 'tick'; steps: number; frame: WorkerFrame | null; audio: Float32Array; save: Uint8Array | null; generation?: number }
  | { type: 'snapshot'; save: Uint8Array | null }
  | { type: 'state'; bytes: Uint8Array }
  | { type: 'cheats'; ok: boolean }
  | { type: 'disposed'; save: Uint8Array | null }
  | { type: 'error'; message: string };
