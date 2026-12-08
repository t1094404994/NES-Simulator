import { Nes } from '../src/nes';
import { loadWasmModule, supportsWasmExceptions, WasmNes } from '../src/wasm';

const input = document.querySelector<HTMLInputElement>('#rom')!;
const button = document.querySelector<HTMLButtonElement>('#run')!;
const result = document.querySelector<HTMLPreElement>('#result')!;
input.addEventListener('change', () => { button.disabled = !input.files?.length; });
button.addEventListener('click', () => {
  void (async () => {
    const file = input.files?.[0];
    if (!file) return;
    button.disabled = true;
    result.textContent = 'Loading...';
    try {
      const rom = await file.arrayBuffer();
      const nativeExceptions = supportsWasmExceptions();
      const module = await loadWasmModule(nativeExceptions ? '/nes/nes-core-eh.mjs' : '/nes/nes-core.mjs');
      const output: string[] = [];
      for (const interval of [1, 16]) {
        const timings: Record<string, number[]> = { JS: [], WASM: [] };
        for (let run = 0; run < 5; run += 1) {
          for (const kind of run % 2 ? ['WASM', 'JS'] : ['JS', 'WASM']) {
            const nes = kind === 'JS' ? new Nes() : new WasmNes(module);
            try {
              nes.setFrameMode(interval === 1 ? 'full' : 'delta');
              if (!nes.loadRom(rom.slice(0))) throw new Error('Unsupported ROM');
              nes.onFrame = () => {};
              nes.onAudio = () => {};
              for (let i = 0; i < 60; i += 1) { nes.step(); if (i % interval === 0) nes.redraw(); }
              const start = performance.now();
              for (let i = 0; i < 180; i += 1) {
                nes.step(); if (i % interval === interval - 1 || i === 179) nes.redraw();
              }
              timings[kind].push(performance.now() - start);
            } finally {
              nes.dispose();
            }
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
          }
        }
        const median = (values: number[]) => values.sort((a, b) => a - b)[2];
        const js = median(timings.JS), wasm = median(timings.WASM);
        output.push(`${interval} steps/present (${interval === 1 ? 'full' : 'delta'}): JS ${js.toFixed(1)} ms, WASM ${wasm.toFixed(1)} ms, JS / WASM ${(js / wasm).toFixed(2)}x`);
      }
      result.textContent = `${file.name}\nWASM exceptions: ${nativeExceptions ? 'native' : 'JS'}\n${output.join('\n')}\n180 frames, median of 5; frame and audio callbacks, no rendering or playback`;
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      button.disabled = false;
    }
  })();
});
