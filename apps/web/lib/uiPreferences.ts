export type LibraryView = 'comfortable' | 'compact';
export type LibrarySort = 'recent' | 'popular' | 'title';

export type PlayerPreferences = {
  speed: string;
  audioEnabled: boolean;
  scale: string;
  renderer: string;
  aspect: string;
};

export type LibraryPreferences = {
  sort: LibrarySort;
  view: LibraryView;
};

const PLAYER_KEY = 'nes_player_preferences';
const LIBRARY_KEY = 'nes_library_preferences';
const RECENT_KEY = 'nes_recent_games';

const DEFAULT_PLAYER: PlayerPreferences = {
  speed: '1',
  audioEnabled: true,
  scale: 'fit',
  renderer: 'auto',
  aspect: '16:9',
};

const DEFAULT_LIBRARY: LibraryPreferences = {
  sort: 'recent',
  view: 'comfortable',
};

function readJson(storage: Pick<Storage, 'getItem'>, key: string): unknown {
  const value = storage.getItem(key);
  return value ? JSON.parse(value) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function readPlayerPreferences(
  storage: Pick<Storage, 'getItem'>,
): PlayerPreferences {
  const value = readJson(storage, PLAYER_KEY);
  if (!isRecord(value)) return { ...DEFAULT_PLAYER };
  const speeds = new Set(['1', '2', '3', '4', '8', '16']);
  const scales = new Set(['fit', '1', '2', '3', '4']);
  const aspects = new Set(['16:9', '4:3', 'native']);
  const renderers = new Set(['auto', 'webgpu', 'webgl', '2d']);
  return {
    speed: typeof value.speed === 'string' && speeds.has(value.speed) ? value.speed : DEFAULT_PLAYER.speed,
    audioEnabled: typeof value.audioEnabled === 'boolean' ? value.audioEnabled : DEFAULT_PLAYER.audioEnabled,
    scale: typeof value.scale === 'string' && scales.has(value.scale) ? value.scale : DEFAULT_PLAYER.scale,
    renderer: typeof value.renderer === 'string' && renderers.has(value.renderer) ? value.renderer : DEFAULT_PLAYER.renderer,
    aspect: typeof value.aspect === 'string' && aspects.has(value.aspect) ? value.aspect : DEFAULT_PLAYER.aspect,
  };
}

export function writePlayerPreferences(
  storage: Pick<Storage, 'setItem'>,
  preferences: PlayerPreferences,
): void {
  storage.setItem(PLAYER_KEY, JSON.stringify(preferences));
}

export function readLibraryPreferences(
  storage: Pick<Storage, 'getItem'>,
): LibraryPreferences {
  const value = readJson(storage, LIBRARY_KEY);
  if (!isRecord(value)) return { ...DEFAULT_LIBRARY };
  return {
    sort: value.sort === 'title' || value.sort === 'popular' || value.sort === 'recent'
      ? value.sort
      : DEFAULT_LIBRARY.sort,
    view: value.view === 'compact' ? 'compact' : DEFAULT_LIBRARY.view,
  };
}

export function writeLibraryPreferences(
  storage: Pick<Storage, 'setItem'>,
  preferences: LibraryPreferences,
): void {
  storage.setItem(LIBRARY_KEY, JSON.stringify(preferences));
}

export function readRecentGames(storage: Pick<Storage, 'getItem'>): string[] {
  const value = readJson(storage, RECENT_KEY);
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').slice(0, 6);
}

export function rememberRecentGame(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  gameId: string,
): void {
  const next = [gameId, ...readRecentGames(storage).filter((id) => id !== gameId)].slice(0, 6);
  storage.setItem(RECENT_KEY, JSON.stringify(next));
}
