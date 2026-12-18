'use client';

import { Button, Flex, Select, Text } from '@radix-ui/themes';
import {
  Nes,
  NesAudioOut,
  NesButton,
  WasmNes,
  loadWasmModule,
  supportsWasmExceptions,
  PLAYER1_KEY_MAP,
  PLAYER2_KEY_MAP,
  detectRenderers,
  openPresenter,
  parseCheatList,
  romSaveKey,
  type NesAspect,
  type NesFrame,
  type NesPixelScale,
  type PrgCheat,
  type NesPresenter,
  type NesRendererKind,
  type WasmModule,
} from 'nes-simulator';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '@/app/providers';
import { deleteBattery, readBattery, readState, writeBattery, writeState } from '@/lib/batterySave';
import { pullCloudState, pushCloudState } from '@/lib/player';
import { readCorePreference, writeCorePreference, readExecutionMode, writeExecutionMode, type CoreKind, type ExecutionMode } from '@/lib/corePreference';
import { WorkerNes } from '@/lib/workerNes';
import { localePath, translateError } from '@/lib/i18n';
import { readPlayerPreferences, writePlayerPreferences, type PlayerPreferences } from '@/lib/uiPreferences';
import { LanguageSwitch } from './SiteHeader';
import { Drawer, useDrawerContainer } from './Drawer';
import { PlayShell } from './PlayShell';
import { TransitionLink } from './TransitionLink';
import { type PadButton } from './VirtualPad';

const ASPECT_PARTS: Record<NesAspect, readonly [number, number]> = {
  '16:9': [16, 9],
  '4:3': [4, 3],
  native: [256, 240],
};

const KEY_MAP_STORAGE = 'nes_key_map';
const GAMEPAD_BUTTONS: Array<[number, NesButton]> = [
  [0, NesButton.A],
  [1, NesButton.B],
  [8, NesButton.SELECT],
  [9, NesButton.START],
  [12, NesButton.UP],
  [13, NesButton.DOWN],
  [14, NesButton.LEFT],
  [15, NesButton.RIGHT],
];

const PAD_TO_NES: Record<PadButton, NesButton> = {
  a: NesButton.A,
  b: NesButton.B,
  select: NesButton.SELECT,
  start: NesButton.START,
  up: NesButton.UP,
  down: NesButton.DOWN,
  left: NesButton.LEFT,
  right: NesButton.RIGHT,
};

const RENDERER_LABEL: Record<NesRendererKind, string> = {
  webgpu: 'WebGPU',
  webgl: 'WebGL',
  '2d': 'Canvas 2D',
};

function toPixelScale(value: string): NesPixelScale {
  if (value === 'fit') {
    return 'fit';
  }
  return Number(value) as NesPixelScale;
}

function MenuSelect({ children }: { children: ReactNode }) {
  const container = useDrawerContainer();
  return (
    <Select.Content container={container ?? undefined} position="popper">
      {children}
    </Select.Content>
  );
}

function paintShot(frame: NesFrame, dest: Uint8ClampedArray): void {
  if (frame.keyframe) {
    dest.set(frame.rgba);
    return;
  }
  for (const tile of frame.tiles) {
    for (let row = 0; row < 8; row += 1) {
      dest.set(
        tile.rgba.subarray(row * 32, row * 32 + 32),
        ((tile.y * 8 + row) * 256 + tile.x * 8) * 4,
      );
    }
  }
}

function stageStyle(aspect: NesAspect): CSSProperties {
  const [width, height] = ASPECT_PARTS[aspect];
  return {
    aspectRatio: `${width} / ${height}`,
    '--ar-w': width,
    '--ar-h': height,
  } as CSSProperties;
}

type EmulatorProps = {
  rom: ArrayBuffer;
  title: string;
  shareUrl: string;
  coverUrl?: string | null;
  coverTransitionName?: string;
  onError?: (message: string) => void;
};

const CORE_LABEL: Record<CoreKind, string> = { js: 'JavaScript', wasm: 'WebAssembly' };

export function Emulator(props: EmulatorProps) {
  const { m } = useI18n();
  const [configuration, setConfiguration] = useState<{ core: CoreKind; mode: ExecutionMode; module: WasmModule | null } | null>(null);
  const [loadError, setLoadError] = useState('');
  const onErrorRef = useRef(props.onError);
  onErrorRef.current = props.onError;

  useEffect(() => {
    let cancelled = false;
    let selected: CoreKind;
    let mode: ExecutionMode;
    try {
      selected = readCorePreference(window.localStorage, window.location.search);
      mode = readExecutionMode(window.localStorage);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Cannot read core setting';
      if (onErrorRef.current) onErrorRef.current(message);
      else setLoadError(message);
      return;
    }
    if (selected === 'js' || mode === 'worker') {
      setConfiguration({ core: selected, mode, module: null });
    } else {
      const url = supportsWasmExceptions() ? '/nes/nes-core-eh.mjs' : '/nes/nes-core.mjs';
      void loadWasmModule(url).then((module) => {
        if (!cancelled) setConfiguration({ core: selected, mode, module });
      }).catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'WASM initialization failed';
        if (onErrorRef.current) onErrorRef.current(message);
        else setLoadError(message);
      });
    }
    return () => { cancelled = true; };
  }, []);

  if (loadError) return <Text color="red">{loadError}</Text>;
  if (!configuration) return <Text>{m.loading}</Text>;
  return <EmulatorPlayer {...props} configuration={configuration} />;
}

function EmulatorPlayer({
  rom,
  title,
  shareUrl,
  coverUrl,
  coverTransitionName,
  onError,
  configuration,
}: EmulatorProps & { configuration: { core: CoreKind; mode: ExecutionMode; module: WasmModule | null } }) {
  const { locale, m } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nesRef = useRef<Nes | WasmNes | WorkerNes | null>(null);
  const screenRef = useRef<NesPresenter | null>(null);
  const audioRef = useRef<NesAudioOut | null>(null);
  const drawRef = useRef<(frame: NesFrame) => void>(() => {});
  const menuOpenRef = useRef(false);
  const onErrorRef = useRef(onError);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(true);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState('1');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [scale, setScale] = useState('fit');
  const [aspect, setAspect] = useState<NesAspect>('16:9');
  const [error, setError] = useState('');
  const [renderer, setRenderer] = useState<NesRendererKind>('2d');
  const [renderers, setRenderers] = useState<NesRendererKind[]>(['2d']);
  const [debug, setDebug] = useState(false);
  const [battery, setBattery] = useState(false);
  const [stats, setStats] = useState({ presentFps: 0, simFps: 0 });
  const activeCore = configuration.core;
  const [selectedCore, setSelectedCore] = useState<CoreKind>(activeCore);
  const [selectedMode, setSelectedMode] = useState<ExecutionMode>(configuration.mode);
  const [coreError, setCoreError] = useState(false);
  const [swapNote, setSwapNote] = useState('');
  const [binding, setBinding] = useState<NesButton | null>(null);
  const [stateNote, setStateNote] = useState('');
  const [cheatText, setCheatText] = useState('');
  const [touch2p, setTouch2p] = useState(false);
  const [modeError, setModeError] = useState(false);
  const [preferenceError, setPreferenceError] = useState(false);
  const [coverVisible, setCoverVisible] = useState(true);
  const debugRef = useRef(debug);
  const flushSaveRef = useRef<() => void>(() => {});
  const discardSaveRef = useRef<() => void>(() => {});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyMapRef = useRef<Record<string, NesButton>>({ ...PLAYER1_KEY_MAP });
  const cheatsRef = useRef<PrgCheat[]>([]);
  const rewindRef = useRef<Uint8Array[]>([]);
  const rewindLock = useRef(false);
  const shotRef = useRef(new Uint8ClampedArray(256 * 240 * 4));
  const shotReadyRef = useRef(false);
  const bindingRef = useRef<NesButton | null>(null);
  const moduleRef = useRef<WasmModule | null>(configuration.module);
  const runtimeRef = useRef(configuration);
  moduleRef.current = configuration.module ?? moduleRef.current;
  bindingRef.current = binding;
  debugRef.current = debug;
  const speedRef = useRef(speed);
  const audioEnabledRef = useRef(audioEnabled);
  const scaleRef = useRef(scale);
  const aspectRef = useRef(aspect);
  speedRef.current = speed;
  audioEnabledRef.current = audioEnabled;
  scaleRef.current = scale;
  aspectRef.current = aspect;
  menuOpenRef.current = menuOpen;
  onErrorRef.current = onError;

  useEffect(() => {
    const { body, documentElement } = document;
    const prevBody = body.style.overflow;
    const prevHtml = documentElement.style.overflow;
    body.style.overflow = 'hidden';
    documentElement.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      documentElement.style.overflow = prevHtml;
    };
  }, []);

  useEffect(() => {
    const found = detectRenderers();
    setRenderers(found);
    try {
      const saved = readPlayerPreferences(window.localStorage);
      const savedRenderer = found.find((item) => item === saved.renderer);
      setSpeed(saved.speed);
      setAudioEnabled(saved.audioEnabled);
      setScale(saved.scale);
      setAspect(saved.aspect as NesAspect);
      setRenderer(savedRenderer ?? found[0] ?? '2d');
    } catch {
      setRenderer(found[0] ?? '2d');
      setPreferenceError(true);
    }
  }, []);

  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setCoverVisible(false), 360);
    return () => window.clearTimeout(timer);
  }, [started]);

  useEffect(() => {
    rewindRef.current = [];
    shotReadyRef.current = false;
    const audio = new NesAudioOut();
    let nes: Nes | WasmNes | WorkerNes;
    try {
      nes = configuration.mode === 'worker' ? new WorkerNes(configuration.core)
        : configuration.module ? new WasmNes(configuration.module) : new Nes();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Worker initialization failed';
      if (onErrorRef.current) onErrorRef.current(message);
      else setError(message);
      audio.dispose();
      return;
    }
    if (nes instanceof WasmNes || nes instanceof WorkerNes) {
      nes.onError = (err) => {
        audio.pause();
        setPaused(true);
        if (onErrorRef.current) onErrorRef.current(err.message);
        else setError(err.message);
      };
    }
    nes.onFrame = (frame) => drawRef.current(frame);
    nes.onPresent = () => screenRef.current?.present();
    nes.onStats = (next) => {
      setStats({
        presentFps: Math.round(next.presentFps),
        simFps: Math.round(next.simFps),
      });
    };
    nes.onAudio = (frame) => audio.push(frame);
    nes.setDebug(debugRef.current);
    nes.setSpeed(Number(speedRef.current));
    nes.setAudioEnabled(audioEnabledRef.current);
    audio.setSpeed(Number(speedRef.current));
    audio.setAudioEnabled(audioEnabledRef.current);
    audioRef.current = audio;
    nesRef.current = nes;
    const saveKey = romSaveKey(rom);
    let cancelled = false;
    let pending: Uint8Array | null = null;
    const flushSave = () => {
      if (!pending) {
        return;
      }
      const bytes = pending;
      pending = null;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      void writeBattery(saveKey, bytes).catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Save failed';
        if (onErrorRef.current) onErrorRef.current(message);
        else setError(message);
      });
    };
    flushSaveRef.current = flushSave;
    discardSaveRef.current = () => { pending = null; };
    nes.onSaveDirty = () => {
      const bytes = nes.exportSave();
      if (!bytes) {
        return;
      }
      pending = bytes;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(flushSave, 500);
    };
    void (async () => {
      try {
        const ok = await nes.loadRom(rom.slice(0));
        if (cancelled) return;
        if (!ok) throw new Error('UNRECOGNIZED_ROM');
        setBattery(nes.hasBattery());
        if (nes.hasBattery()) {
          const saved = await readBattery(saveKey);
          if (saved && !cancelled) nes.importSave(saved);
        }
        if (!cancelled) {
          void Promise.resolve(nes.setCheats(cheatsRef.current));
          nes.requestKeyframe();
          nes.redraw();
          setReady(true);
        }
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error && err.message ? err.message : 'LOAD_FAILED';
        if (onErrorRef.current) onErrorRef.current(message);
        else setError(message);
      }
    })();
    const onHide = () => { if (nes instanceof WorkerNes) nes.snapshot(); flushSave(); };
    window.addEventListener('pagehide', onHide);

    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || menuOpenRef.current) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return;
      }
      const pressed = event.type === 'keydown';
      if (bindingRef.current && pressed) {
        event.preventDefault();
        const button = bindingRef.current;
        bindingRef.current = null;
        const next = { ...keyMapRef.current };
        for (const code of Object.keys(next)) {
          if (next[code] === button) delete next[code];
        }
        next[event.code] = button;
        keyMapRef.current = next;
        try { window.localStorage.setItem(KEY_MAP_STORAGE, JSON.stringify(next)); } catch { setPreferenceError(true); }
        setBinding(null);
        return;
      }
      const active = nesRef.current;
      if (!active) return;
      const button1 = keyMapRef.current[event.code];
      const button2 = PLAYER2_KEY_MAP[event.code];
      if (button1 === undefined && button2 === undefined) {
        return;
      }
      event.preventDefault();
      if (button1 !== undefined) {
        active.setButton(1, button1, pressed);
      }
      if (button2 !== undefined) {
        active.setButton(2, button2, pressed);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('pagehide', onHide);
      flushSave();
      flushSaveRef.current = () => {};
      discardSaveRef.current = () => {};
      if (nes instanceof WorkerNes) {
        void nes.finish().then((save) => {
          if (save) return writeBattery(saveKey, save);
        }).catch((err: unknown) => {
          const message = err instanceof Error ? err.message : 'Save failed';
          if (onErrorRef.current) onErrorRef.current(message);
          else console.error(message);
        });
      } else nes.dispose();
      audio.dispose();
      nesRef.current = null;
      audioRef.current = null;
      setStarted(false);
      setPaused(true);
      setReady(false);
    };
  }, [rom, configuration]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const nes = nesRef.current;
    if (!canvas || !stage || !nes) {
      return;
    }
    let cancelled = false;
    let presenter: NesPresenter | null = null;
    let observer: ResizeObserver | null = null;

    openPresenter(canvas, renderer).then((next) => {
      if (cancelled) {
        next.dispose();
        return;
      }
      next.setAspect(aspectRef.current);
      next.setPixelScale(toPixelScale(scaleRef.current));
      presenter = next;
      screenRef.current = next;
      drawRef.current = (frame) => {
        paintShot(frame, shotRef.current);
        shotReadyRef.current = true;
        next.draw(frame);
      };
      const rect = stage.getBoundingClientRect();
      next.resize(rect.width, rect.height);
      nes.requestKeyframe();
      nes.redraw();
      observer = new ResizeObserver(() => {
        const box = stage.getBoundingClientRect();
        next.resize(box.width, box.height);
        nes.redraw();
      });
      observer.observe(stage);
    }).catch(() => {
      if (!cancelled && renderer !== '2d') {
        setRenderer('2d');
      }
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      presenter?.dispose();
      drawRef.current = () => {};
      if (screenRef.current === presenter) {
        screenRef.current = null;
      }
    };
  }, [renderer]);

  useEffect(() => {
    screenRef.current?.setAspect(aspect);
    nesRef.current?.redraw();
  }, [aspect]);

  useEffect(() => {
    screenRef.current?.setPixelScale(toPixelScale(scale));
    nesRef.current?.redraw();
  }, [scale]);

  useEffect(() => {
    const multiplier = Number(speed);
    nesRef.current?.setSpeed(multiplier);
    audioRef.current?.setSpeed(multiplier);
  }, [speed]);

  useEffect(() => {
    nesRef.current?.setAudioEnabled(audioEnabled);
    audioRef.current?.setAudioEnabled(audioEnabled);
  }, [audioEnabled]);

  useEffect(() => {
    nesRef.current?.setDebug(debug);
  }, [debug]);

  function clearSave() {
    const nes = nesRef.current;
    if (!nes) {
      return;
    }
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    discardSaveRef.current();
    const resume = started && !paused;
    setReady(false);
    nes.pause();
    audioRef.current?.pause();
    if (nes instanceof WorkerNes) nes.beginReset();
    const key = romSaveKey(rom);
    void deleteBattery(key).then(async () => {
      if (nesRef.current !== nes) {
        return;
      }
      if (!await nes.loadRom(rom.slice(0))) throw new Error('UNRECOGNIZED_ROM');
      if (nesRef.current !== nes) return;
      nes.requestKeyframe();
      nes.redraw();
      setReady(true);
      if (resume) {
        audioRef.current?.resume();
        nes.start();
      }
    }).catch((err: unknown) => {
      setPaused(true);
      const message = err instanceof Error ? err.message : 'LOAD_FAILED';
      if (onErrorRef.current) onErrorRef.current(message);
      else setError(message);
    });
  }

  function applySpeed(value: string) {
    setSpeed(value);
    const multiplier = Number(value);
    nesRef.current?.setSpeed(multiplier);
    audioRef.current?.setSpeed(multiplier);
    savePlayerPreferences({ speed: value });
  }

  function toggleAudio() {
    const enabled = !audioEnabled;
    setAudioEnabled(enabled);
    nesRef.current?.setAudioEnabled(enabled);
    audioRef.current?.setAudioEnabled(enabled);
    savePlayerPreferences({ audioEnabled: enabled });
  }

  function savePlayerPreferences(patch: Partial<PlayerPreferences>) {
    try {
      writePlayerPreferences(window.localStorage, {
        speed,
        audioEnabled,
        scale,
        renderer,
        aspect,
        ...patch,
      });
      setPreferenceError(false);
    } catch {
      setPreferenceError(true);
    }
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY_MAP_STORAGE);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, number>;
      const next: Record<string, NesButton> = {};
      for (const [code, button] of Object.entries(parsed)) {
        if (button >= NesButton.A && button <= NesButton.RIGHT) next[code] = button;
      }
      if (Object.keys(next).length) keyMapRef.current = next;
    } catch {
      setPreferenceError(true);
    }
  }, []);

  useEffect(() => {
    if (!started) return;
    let frame = 0;
    const held = new Map<NesButton, boolean>();
    const poll = () => {
      const pads = navigator.getGamepads?.() ?? [];
      const pad = Array.from(pads).find((item) => item && item.connected);
      const nes = nesRef.current;
      if (pad && nes) {
        const down = new Map<NesButton, boolean>();
        for (const [index, button] of GAMEPAD_BUTTONS) down.set(button, Boolean(pad.buttons[index]?.pressed));
        const axisX = pad.axes[0] ?? 0;
        const axisY = pad.axes[1] ?? 0;
        if (axisX < -0.5) down.set(NesButton.LEFT, true);
        if (axisX > 0.5) down.set(NesButton.RIGHT, true);
        if (axisY < -0.5) down.set(NesButton.UP, true);
        if (axisY > 0.5) down.set(NesButton.DOWN, true);
        for (const button of [NesButton.A, NesButton.B, NesButton.SELECT, NesButton.START, NesButton.UP, NesButton.DOWN, NesButton.LEFT, NesButton.RIGHT]) {
          const pressed = down.get(button) === true;
          if (held.get(button) !== pressed) {
            held.set(button, pressed);
            nes.setButton(1, button, pressed);
          }
        }
      }
      frame = window.requestAnimationFrame(poll);
    };
    frame = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(frame);
  }, [started]);

  useEffect(() => {
    if (!started || paused) return;
    let pending = false;
    const timer = window.setInterval(() => {
      const nes = nesRef.current;
      if (!nes || pending || rewindLock.current) return;
      pending = true;
      void Promise.resolve(nes.exportState()).then((bytes) => {
        if (rewindLock.current) return;
        const ring = rewindRef.current;
        ring.push(bytes.slice());
        if (ring.length > 30) ring.shift();
      }).catch(() => undefined).finally(() => {
        pending = false;
      });
    }, 400);
    return () => window.clearInterval(timer);
  }, [paused, started]);

  async function swapRuntime(core: CoreKind, mode: ExecutionMode) {
    const previous = nesRef.current;
    const audio = audioRef.current;
    if (!previous || !audio || !ready) {
      setSwapNote(m.swapFailed);
      return;
    }
    const wasRunning = started && !paused;
    previous.pause();
    audio.pause();
    try {
      const exported = previous.exportState();
      const state = exported instanceof Promise ? await exported : exported;
      let module = moduleRef.current;
      if (core === 'wasm' && mode === 'main' && !module) {
        const url = supportsWasmExceptions() ? '/nes/nes-core-eh.mjs' : '/nes/nes-core.mjs';
        module = await loadWasmModule(url);
        moduleRef.current = module;
      }
      const next = mode === 'worker' ? new WorkerNes(core) : module && core === 'wasm' ? new WasmNes(module) : new Nes();
      next.onFrame = (frame) => drawRef.current(frame);
      next.onPresent = () => screenRef.current?.present();
      next.onAudio = (frame) => audio.push(frame);
      next.onStats = (stats) => setStats({ presentFps: Math.round(stats.presentFps), simFps: Math.round(stats.simFps) });
      if (next instanceof WasmNes || next instanceof WorkerNes) {
        next.onError = (err) => {
          audio.pause();
          setPaused(true);
          if (onErrorRef.current) onErrorRef.current(err.message);
          else setError(err.message);
        };
      }
      next.setDebug(debugRef.current);
      next.setSpeed(Number(speedRef.current));
      next.setAudioEnabled(audioEnabledRef.current);
      const ok = await next.loadRom(rom.slice(0));
      if (!ok) throw new Error('UNRECOGNIZED_ROM');
      next.importState(state);
      void Promise.resolve(next.setCheats(cheatsRef.current));
      rewindRef.current = [];
      if (previous instanceof WorkerNes) void previous.finish();
      else previous.dispose();
      nesRef.current = next;
      runtimeRef.current = { core, mode, module };
      writeCorePreference(window.localStorage, window.history, window.location.href, core);
      writeExecutionMode(window.localStorage, mode);
      setSelectedCore(core);
      setSelectedMode(mode);
      setSwapNote('');
      next.requestKeyframe();
      next.redraw();
      if (wasRunning) {
        audio.resume();
        next.start();
        setPaused(false);
      }
    } catch {
      audio.resume();
      if (wasRunning) previous.start();
      setSwapNote(m.swapFailed);
    }
  }

  function applyCore(value: string) {
    if (value !== 'js' && value !== 'wasm') {
      setCoreError(true);
      return;
    }
    setCoreError(false);
    void swapRuntime(value, runtimeRef.current.mode);
  }

  function applyMode(value: string) {
    if (value !== 'main' && value !== 'worker') { setModeError(true); return; }
    setModeError(false);
    void swapRuntime(runtimeRef.current.core, value);
  }

  async function saveSlot(slot: number) {
    const nes = nesRef.current;
    if (!nes) return;
    try {
      const exported = nes.exportState();
      const bytes = exported instanceof Promise ? await exported : exported;
      await writeState(romSaveKey(rom), slot, bytes);
      void pushCloudState(romSaveKey(rom), slot, bytes);
      setStateNote(m.stateSaved);
    } catch {
      setStateNote(m.stateFailed);
    }
  }

  async function loadSlot(slot: number) {
    const nes = nesRef.current;
    if (!nes) return;
    try {
      const key = romSaveKey(rom);
      let bytes = await readState(key, slot);
      if (!bytes) bytes = await pullCloudState(key, slot);
      if (!bytes) {
        setStateNote(m.stateMissing);
        return;
      }
      await writeState(key, slot, bytes);
      nes.importState(bytes);
      nes.requestKeyframe();
      nes.redraw();
      setStateNote(m.stateSaved);
    } catch {
      setStateNote(m.stateFailed);
    }
  }

  async function rewind() {
    const nes = nesRef.current;
    const bytes = rewindRef.current.pop();
    if (!nes || !bytes) {
      setStateNote(m.rewindEmpty);
      return;
    }
    rewindLock.current = true;
    try {
      nes.importState(bytes);
      nes.requestKeyframe();
      nes.redraw();
      setStateNote(m.rewind);
    } catch {
      setStateNote(m.stateFailed);
    } finally {
      window.setTimeout(() => {
        rewindLock.current = false;
      }, 500);
    }
  }

  function screenshot() {
    if (!shotReadyRef.current) {
      setStateNote(m.stateFailed);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.putImageData(new ImageData(shotRef.current.slice(), 256, 240), 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title}.png`;
      link.click();
      URL.revokeObjectURL(url);
      setStateNote(m.screenshotSaved);
    });
  }

  async function applyCheats() {
    const parsed = parseCheatList(cheatText);
    cheatsRef.current = parsed.cheats;
    const nes = nesRef.current;
    if (!nes) return;
    const ok = await Promise.resolve(nes.setCheats(parsed.cheats));
    if (!ok) {
      setStateNote(m.cheatsUnsupported);
      return;
    }
    setStateNote(parsed.rejected ? `${m.cheatsApplied(parsed.cheats.length)} · ${m.cheatsRejected(parsed.rejected)}` : m.cheatsApplied(parsed.cheats.length));
  }

  function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.requestFullscreen();
  }

  function begin() {
    const audio = audioRef.current;
    const nes = nesRef.current;
    if (!audio || !nes || !ready) {
      return;
    }
    audio.unlock();
    audio.setSpeed(Number(speedRef.current));
    audio.resume();
    nes.setSpeed(Number(speedRef.current));
    nes.start();
    setStarted(true);
    setPaused(false);
  }

  function togglePause() {
    if (!started) {
      begin();
      return;
    }
    if (paused) {
      audioRef.current?.setSpeed(Number(speedRef.current));
      audioRef.current?.resume();
      nesRef.current?.start();
      setPaused(false);
    } else {
      nesRef.current?.pause();
      audioRef.current?.pause();
      setPaused(true);
    }
  }

  const pauseLabel = !started ? m.start : paused ? m.resume : m.pause;
  const homeHref = localePath(locale, '/');

  return (
    <PlayShell
      title={title}
      shareUrl={shareUrl}
      coverUrl={coverVisible ? coverUrl : null}
      coverTransitionName={coverTransitionName}
      starting={started && coverVisible}
      stageRef={stageRef}
      stageStyle={stageStyle(aspect)}
      onMenu={() => setMenuOpen(true)}
      touchPlayers={touch2p ? 2 : 1}
      onButton={(button, pressed, player) => {
        nesRef.current?.setButton(player, PAD_TO_NES[button], pressed);
      }}
      stage={
        <>
          <canvas key={renderer} ref={canvasRef} />
          {debug && started ? (
            <p className="fps-debug">{m.fps(stats.presentFps, stats.simFps)}</p>
          ) : null}
          {error ? (
            <div className="stage-overlay">
              <Text color="red">{translateError(error, m)}</Text>
            </div>
          ) : started ? null : (
            <div className="stage-overlay start-overlay">
              <div className="start-prompt">
                <Button className="start-button" size="4" disabled={!ready} onClick={begin}>
                  <span aria-hidden="true">▶</span>
                  {m.start}
                </Button>
                <Text size="2">{m.pressToStart}</Text>
              </div>
            </div>
          )}
        </>
      }
      menu={
      <Drawer
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title={title}
        description={m.keyboardHelp}
      >
        <div className="drawer-language">
          <LanguageSwitch />
        </div>
        {error ? <Text color="red">{translateError(error, m)}</Text> : null}
        <section className="drawer-section">
          <Text className="drawer-section-title" size="2">{m.controlsSection}</Text>
          <div className="drawer-action-grid">
            <Button disabled={!ready} onClick={togglePause}>{pauseLabel}</Button>
            <Button variant={audioEnabled ? 'solid' : 'soft'} onClick={toggleAudio}>
              {audioEnabled ? m.audioOn : m.audioOff}
            </Button>
            <Button variant={debug ? 'solid' : 'soft'} onClick={() => setDebug((on) => !on)}>
              {debug ? m.debugOn : m.debugOff}
            </Button>
            {battery ? (
              <Button variant="soft" color="gray" disabled={!ready} onClick={clearSave}>{m.clearSave}</Button>
            ) : null}
            <Button variant="soft" disabled={!ready} onClick={toggleFullscreen}>{m.fullscreen}</Button>
            <Button variant="soft" disabled={!ready || !started} onClick={() => void rewind()}>{m.rewind}</Button>
            <Button variant="soft" disabled={!ready || !started} onClick={screenshot}>{m.screenshot}</Button>
            <Button variant={touch2p ? 'solid' : 'soft'} onClick={() => setTouch2p((value) => !value)}>{m.touch2p}</Button>
          </div>
          <label className="drawer-cheats-block">
            <Text className="drawer-section-title" size="2">{m.cheats}</Text>
            <textarea className="drawer-cheats" value={cheatText} onChange={(event) => setCheatText(event.target.value)} placeholder={m.cheatsHint} spellCheck={false} />
            <Button size="1" variant="soft" disabled={!ready} onClick={() => void applyCheats()}>{m.cheats}</Button>
          </label>
          <Flex gap="2" wrap="wrap">
            {[1, 2, 3].map((slot) => (
              <Flex key={slot} gap="1">
                <Button size="1" variant="soft" disabled={!ready} onClick={() => void saveSlot(slot)}>{m.saveState} {slot}</Button>
                <Button size="1" variant="outline" disabled={!ready} onClick={() => void loadSlot(slot)}>{m.loadState} {slot}</Button>
              </Flex>
            ))}
          </Flex>
          {stateNote ? <Text size="1" color="gray">{stateNote}</Text> : null}
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.speed}</Text>
            <Select.Root value={speed} onValueChange={applySpeed}>
              <Select.Trigger style={{ width: '100%' }} />
              <MenuSelect>
                <Select.Item value="1">1x</Select.Item>
                <Select.Item value="2">2x</Select.Item>
                <Select.Item value="3">3x</Select.Item>
                <Select.Item value="4">4x</Select.Item>
                <Select.Item value="8">8x</Select.Item>
                <Select.Item value="16">16x</Select.Item>
              </MenuSelect>
            </Select.Root>
          </Flex>
          {preferenceError ? <Text size="1" color="red">{m.preferenceFailed}</Text> : null}
        </section>
        <section className="drawer-section">
          <Text className="drawer-section-title" size="2">{m.displaySection}</Text>
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.pixels}</Text>
            <Select.Root value={scale} onValueChange={(value) => {
              setScale(value);
              savePlayerPreferences({ scale: value });
            }}>
              <Select.Trigger style={{ width: '100%' }} />
              <MenuSelect>
                <Select.Item value="fit">{m.fit}</Select.Item>
                <Select.Item value="1">1x</Select.Item>
                <Select.Item value="2">2x</Select.Item>
                <Select.Item value="3">3x</Select.Item>
                <Select.Item value="4">4x</Select.Item>
              </MenuSelect>
            </Select.Root>
          </Flex>
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.renderer}</Text>
            <Select.Root value={renderer} onValueChange={(value) => {
              setRenderer(value as NesRendererKind);
              savePlayerPreferences({ renderer: value });
            }}>
              <Select.Trigger style={{ width: '100%' }} />
              <MenuSelect>
                {renderers.map((kind) => (
                  <Select.Item key={kind} value={kind}>{RENDERER_LABEL[kind]}</Select.Item>
                ))}
              </MenuSelect>
            </Select.Root>
          </Flex>
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.aspect}</Text>
            <Select.Root value={aspect} onValueChange={(value) => {
              setAspect(value as NesAspect);
              savePlayerPreferences({ aspect: value });
            }}>
              <Select.Trigger style={{ width: '100%' }} />
              <MenuSelect>
                <Select.Item value="16:9">16:9</Select.Item>
                <Select.Item value="4:3">4:3</Select.Item>
                <Select.Item value="native">{m.native}</Select.Item>
              </MenuSelect>
            </Select.Root>
          </Flex>
        </section>
        <section className="drawer-section">
          <Text className="drawer-section-title" size="2">{m.advancedSection}</Text>
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.core}</Text>
            <Select.Root value={selectedCore} onValueChange={applyCore}>
              <Select.Trigger aria-label={m.core} style={{ width: '100%' }} />
              <MenuSelect>
                <Select.Item value="js">{CORE_LABEL.js}</Select.Item>
                <Select.Item value="wasm">{CORE_LABEL.wasm}</Select.Item>
              </MenuSelect>
            </Select.Root>
            <Text size="1" color="gray">{m.coreActive(CORE_LABEL[activeCore])}</Text>
            <Text size="1" color="gray">{m.coreRestart}</Text>
            {swapNote ? <Text size="1" color="red">{swapNote}</Text> : null}
            {coreError ? <Text size="1" color="red">{m.coreSettingFailed}</Text> : null}
          </Flex>
          <Flex direction="column" gap="1">
            <Text size="2" color="gray">{m.execution}</Text>
            <Select.Root value={selectedMode} onValueChange={applyMode}>
              <Select.Trigger aria-label={m.execution} style={{ width: '100%' }} />
              <MenuSelect>
                <Select.Item value="main">{m.executionMain}</Select.Item>
                <Select.Item value="worker">{m.executionWorker}</Select.Item>
              </MenuSelect>
            </Select.Root>
            <Text size="1" color="gray">{m.coreActive(selectedMode === 'worker' ? m.executionWorker : m.executionMain)}</Text>
            <Text size="1" color="gray">{m.coreRestart}</Text>
            <Button size="1" variant="soft" onClick={() => {
              keyMapRef.current = { ...PLAYER1_KEY_MAP };
              window.localStorage.removeItem(KEY_MAP_STORAGE);
              setBinding(null);
            }}>{m.resetKeys}</Button>
            <Flex gap="1" wrap="wrap">
              {([
                [NesButton.A, 'A'],
                [NesButton.B, 'B'],
                [NesButton.SELECT, 'Select'],
                [NesButton.START, 'Start'],
                [NesButton.UP, '↑'],
                [NesButton.DOWN, '↓'],
                [NesButton.LEFT, '←'],
                [NesButton.RIGHT, '→'],
              ] as const).map(([button, label]) => (
                <Button key={button} size="1" variant={binding === button ? 'solid' : 'outline'} onClick={() => setBinding(button)}>
                  {binding === button ? m.pressKey : label}
                </Button>
              ))}
            </Flex>
            {modeError ? <Text size="1" color="red">{m.executionSettingFailed}</Text> : null}
          </Flex>
        </section>
        <Button asChild variant="soft" color="gray">
          <TransitionLink href={homeHref}>{m.backHome}</TransitionLink>
        </Button>
      </Drawer>
      }
    />
  );
}
