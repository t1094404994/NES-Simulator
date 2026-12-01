export interface GameItem {
  id: string;
  title: string;
  coverUrl: string;
  createdAt: number;
}

export interface AdminUser {
  email: string;
  role: string;
}

export interface GameStat {
  id: string;
  title: string;
  coverUrl: string;
  plays: number;
  players: number;
  lastPlayedAt: number | null;
}

export interface AdminStats {
  visitors: { total: number; today: number };
  plays: { total: number };
  games: number;
  gameStats: GameStat[];
}

export const API = {
  health: '/api/health',
  games: '/api/games',
  game: (id: string) => `/api/games/${id}`,
  cover: (id: string) => `/api/games/${id}/cover`,
  rom: (id: string) => `/roms/${id}.nes`,
  adminGames: '/api/admin/games',
  adminGame: (id: string) => `/api/admin/games/${id}`,
  adminGameCover: (id: string) => `/api/admin/games/${id}/cover`,
  adminLogin: '/api/admin/login',
  adminLogout: '/api/admin/logout',
  adminMe: '/api/admin/me',
  adminStats: '/api/admin/stats',
  trackVisit: '/api/track/visit',
  trackPlay: '/api/track/play',
} as const;

export function apiUrl(base: string, path: string): string {
  const root = base.replace(/\/$/, '');
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

export function coverSrc(base: string, coverUrl: string): string {
  if (coverUrl.startsWith('http')) {
    return coverUrl;
  }
  return apiUrl(base, coverUrl);
}

export function toGameItem(game: {
  id: string;
  title: string;
  createdAt: number;
  coverExt?: string | null;
  coverRev?: number;
}): GameItem {
  const rev = game.coverRev ?? 0;
  return {
    id: game.id,
    title: game.title,
    coverUrl: game.coverExt ? `/covers/${game.id}.${game.coverExt}?v=${rev}` : API.cover(game.id),
    createdAt: game.createdAt,
  };
}
