import { Nes } from '../src/nes';
import { loadWasmModule, supportsWasmExceptions, WasmNes } from '../src/wasm';

const input = document.querySelector<HTMLInputElement>('#rom')!;
const core = document.querySelector<HTMLSelectElement>('#core')!;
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
      const nativeExceptions = core.value === 'both' && supportsWasmExceptions();
      const module = core.value === 'both'
        ? await loadWasmModule(nativeExceptions ? '/nes/nes-core-eh.mjs' : '/nes/nes-core.mjs')
        : null;
      if (module && !module._nes_step_frame_no_video) {
        throw new Error('WASM core lacks the experimental no-video API; rebuild it with pnpm --filter nes-simulator build:wasm');
      }
      const output: string[] = [];
      for (const interval of [1, 4, 16]) {
        const timings: Record<string, number[]> = { JS: [] };
        if (module) timings.WASM = [];
        if (interval > 1) {
          timings['JS no-video'] = [];
          if (module) timings['WASM no-video'] = [];
        }
        for (let run = 0; run < 5; run += 1) {
          const kinds = Object.keys(timings);
          if (run % 2) kinds.reverse();
          for (const kind of kinds) {
            let nes: Nes | WasmNes;
            if (kind.startsWith('JS')) nes = new Nes();
            else {
              if (!module) throw new Error('WASM module not loaded');
              nes = new WasmNes(module);
            }
            const skipPixels = kind.endsWith('no-video');
            try {
              nes.setFrameMode(interval === 1 ? 'full' : 'delta');
              if (!nes.loadRom(rom.slice(0))) throw new Error('Unsupported ROM');
              nes.onFrame = () => {};
              nes.onAudio = () => {};
              for (let i = 0; i < 64; i += 1) {
                const present = i % interval === interval - 1;
                nes.step(!skipPixels || present);
                if (present) nes.redraw();
              }
              const start = performance.now();
              for (let i = 0; i < 192; i += 1) {
                const present = i % interval === interval - 1;
                nes.step(!skipPixels || present);
                if (present) nes.redraw();
              }
              timings[kind].push(performance.now() - start);
            } finally {
              nes.dispose();
            }
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
          }
        }
        const median = (values: number[]) => values.sort((a, b) => a - b)[2];
        const results = Object.fromEntries(Object.entries(timings).map(([kind, values]) => [kind, median(values)]));
        output.push(`${interval} steps/present (${interval === 1 ? 'full' : 'delta'}): ${Object.entries(results).map(([kind, ms]) => `${kind} ${ms.toFixed(1)} ms (${(192000 / ms).toFixed(0)} sim fps)`).join(', ')}`);
        if (interval > 1) {
          const wasmSpeedup = module ? `, WASM ${(results.WASM / results['WASM no-video']).toFixed(2)}x` : '';
          output.push(`  no-video speedup: JS ${(results.JS / results['JS no-video']).toFixed(2)}x${wasmSpeedup}`);
        }
      }
      result.textContent = `${file.name}\n${module ? `WASM exceptions: ${nativeExceptions ? 'native' : 'JS'}\n` : ''}${output.join('\n')}\n192 frames, median of 5; frame and audio callbacks, no rendering, playback, Worker or real-time scheduling. Sim fps is throughput, not displayed fps.`;
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      button.disabled = false;
    }
  })();
});
