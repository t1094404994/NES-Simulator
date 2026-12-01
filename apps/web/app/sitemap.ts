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
  const newest = games?.reduce((max, game) => Math.max(max, game.updatedAt), 0) ?? 0;
  addPath(pages, '/', newest ? new Date(newest) : undefined, 'daily', 1);
  addPath(pages, '/play/local', undefined, 'monthly', 0.6);
  if (!games) {
    return pages;
  }
  for (const game of games) {
    addPath(pages, gamePublicPath(game), new Date(game.updatedAt), 'weekly', 0.8);
  }
  return pages;
}
