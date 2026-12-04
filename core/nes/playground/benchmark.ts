import { Nes } from '../src/nes';
import { loadWasmModule, WasmNes } from '../src/wasm';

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
      const module = await loadWasmModule('/nes/nes-core.mjs');
      const timings: Record<string, number[]> = { JS: [], WASM: [] };
      for (let run = 0; run < 5; run += 1) {
        for (const kind of run % 2 ? ['WASM', 'JS'] : ['JS', 'WASM']) {
          const nes = kind === 'JS' ? new Nes() : new WasmNes(module);
          try {
            if (nes instanceof Nes) nes.setFrameMode('full');
            if (!nes.loadRom(rom.slice(0))) throw new Error('Unsupported ROM');
            nes.onFrame = () => {};
            nes.onAudio = () => {};
            for (let i = 0; i < 60; i += 1) { nes.step(); nes.redraw(); }
            const start = performance.now();
            for (let i = 0; i < 180; i += 1) { nes.step(); nes.redraw(); }
            timings[kind].push(performance.now() - start);
          } finally {
            nes.dispose();
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }
      const median = (values: number[]) => values.sort((a, b) => a - b)[2];
      const js = median(timings.JS), wasm = median(timings.WASM);
      result.textContent = `${file.name}\nJS: ${js.toFixed(1)} ms\nWASM: ${wasm.toFixed(1)} ms\nJS / WASM: ${(js / wasm).toFixed(2)}x\n180 frames, median of 5; full frame and audio callbacks`;
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      button.disabled = false;
    }
  })();
});
