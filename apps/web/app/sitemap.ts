import type { MetadataRoute } from 'next';
import { gamePublicPath } from '@nes/shared';
import { fetchGames } from '@/lib/games';
import { locales, localePath, type Locale } from '@/lib/i18n';
import { SITE_URL } from '@/lib/seo';

function localizedUrl(locale: Locale, path: string): string {
  const localized = localePath(locale, path);
  if (localized === '/') {
    return SITE_URL;
  }
  return `${SITE_URL}${localized}`;
}

function languageLinks(path: string): Record<string, string> {
  return {
    'zh-CN': localizedUrl('zh', path),
    en: localizedUrl('en', path),
    'x-default': localizedUrl('zh', path),
  };
}

function validDate(value: unknown): Date | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function gameModified(game: { updatedAt?: unknown; createdAt?: unknown }): Date | undefined {
  return validDate(game.updatedAt) ?? validDate(game.createdAt);
}

function addPath(
  pages: MetadataRoute.Sitemap,
  path: string,
  lastModified: Date | undefined,
  changeFrequency: 'daily' | 'weekly' | 'monthly',
  priority: number,
) {
  for (const locale of locales) {
    pages.push({
      url: localizedUrl(locale, path),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates: { languages: languageLinks(path) },
    });
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [];
  const games = await fetchGames();
  const newest = games?.reduce((max, game) => {
    const modified = gameModified(game)?.getTime() ?? 0;
    return Math.max(max, modified);
  }, 0) ?? 0;
  addPath(pages, '/', newest ? new Date(newest) : undefined, 'daily', 1);
  addPath(pages, '/play/local', undefined, 'monthly', 0.6);
  addPath(pages, '/privacy', undefined, 'monthly', 0.3);
  addPath(pages, '/terms', undefined, 'monthly', 0.3);
  addPath(pages, '/copyright', undefined, 'monthly', 0.3);
  addPath(pages, '/account', undefined, 'monthly', 0.3);
  if (!games) {
    throw new Error('游戏列表暂时无法加载');
  }
  for (const game of games) {
    addPath(pages, gamePublicPath(game), gameModified(game), 'weekly', 0.8);
  }
  return pages;
}
