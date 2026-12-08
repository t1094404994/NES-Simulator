import type { NesButton, NesFrameTile, NesPlayer } from 'nes-simulator';

export type WorkerRequest =
  | { type: 'load'; rom: ArrayBuffer; core: 'js' | 'wasm' }
  | { type: 'tick'; advance: boolean; redraw: boolean; keyframe: boolean }
  | { type: 'button'; player: NesPlayer; button: NesButton; pressed: boolean }
  | { type: 'speed'; speed: number }
  | { type: 'start' | 'pause' | 'snapshot' | 'dispose' }
  | { type: 'import'; bytes: Uint8Array };

export type WorkerFrame = {
  keyframe: boolean;
  rgba: Uint8ClampedArray | null;
  tiles: NesFrameTile[];
};

export type WorkerResponse =
  | { type: 'loaded'; ok: boolean; battery: boolean; save: Uint8Array | null }
  | { type: 'tick'; steps: number; frame: WorkerFrame | null; audio: Float32Array; save: Uint8Array | null }
  | { type: 'snapshot'; save: Uint8Array | null }
  | { type: 'disposed'; save: Uint8Array | null }
  | { type: 'error'; message: string };
