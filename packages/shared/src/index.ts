export interface GameItem {
  id: string;
  title: string;
  titleZh: string;
  titleEn: string;
  slug: string | null;
  coverUrl: string;
  description: string;
  category: string;
  published: boolean;
  featured: boolean;
  createdAt: number;
  updatedAt: number;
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

export interface DailyStat {
  day: string;
  visits: number;
  plays: number;
}

export interface AdminStats {
  visitors: { total: number; today: number };
  plays: { total: number };
  games: number;
  gameStats: GameStat[];
  daily: DailyStat[];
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
  adminPassword: '/api/admin/password',
  adminGameRom: (id: string) => `/api/admin/games/${id}/rom`,
  trackVisit: '/api/track/visit',
  trackPlay: '/api/track/play',
  authRegister: '/api/auth/register',
  authLogin: '/api/auth/login',
  authLogout: '/api/auth/logout',
  authMe: '/api/auth/me',
  favorites: '/api/me/favorites',
  cloudState: '/api/me/states',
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
  titleZh?: string;
  titleEn?: string;
  slug?: string | null;
  createdAt: number;
  updatedAt?: number;
  coverExt?: string | null;
  coverRev?: number;
  description?: string;
  category?: string;
  published?: boolean;
  featured?: boolean;
}): GameItem {
  const rev = game.coverRev ?? 0;
  return {
    id: game.id,
    title: game.title,
    titleZh: game.titleZh ?? '',
    titleEn: game.titleEn ?? '',
    slug: game.slug ?? null,
    coverUrl: game.coverExt ? `/covers/${game.id}.${game.coverExt}?v=${rev}` : API.cover(game.id),
    description: game.description ?? '',
    category: game.category ?? '',
    published: game.published ?? true,
    featured: game.featured ?? false,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt ?? game.createdAt,
  };
}

/** 小写，去掉撇号，其余非字母数字收成连字符。 */
export function slugifyEnglishName(name: string): string {
  return name
    .replace(/['’‘]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
}

export function gameTitle(
  game: { title: string; titleZh?: string; titleEn?: string },
  locale: 'zh' | 'en',
): string {
  const zh = game.titleZh ?? '';
  const en = game.titleEn ?? '';
  if (locale === 'en') {
    return en || zh || game.title;
  }
  return zh || en || game.title;
}

export function gamePublicPath(game: { id: string; slug?: string | null }): string {
  return `/play/${game.slug || game.id}`;
}
