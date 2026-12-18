import type { Metadata } from 'next';
import { localePath, ogLocale, type Locale } from '@/lib/i18n';

export const SITE_NAME = 'NES Simulator';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.nes-simulator.com';
export const WEBSITE_ID = `${SITE_URL}/#website`;

const SHARE_WIDTH = 1200;
const SHARE_HEIGHT = 630;

export function absoluteUrl(locale: Locale, path: string): string {
  const localized = localePath(locale, path);
  if (localized === '/') {
    return SITE_URL;
  }
  return `${SITE_URL}${localized}`;
}

export function languageAlternates(path: string): Record<string, string> {
  return {
    'zh-CN': absoluteUrl('zh', path),
    en: absoluteUrl('en', path),
    'x-default': absoluteUrl('zh', path),
  };
}

export function shareImagePath(
  locale: Locale,
  target: { page?: 'local'; game?: string } = {},
): string {
  const params = new URLSearchParams({ lang: locale });
  if (target.game) {
    params.set('game', target.game);
  } else if (target.page === 'local') {
    params.set('page', 'local');
  }
  return `${SITE_URL}/og.png?${params.toString()}`;
}

function absoluteAsset(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `${SITE_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

export function pageMeta(input: {
  title: string;
  heading?: string;
  description: string;
  path: string;
  locale: Locale;
  index?: boolean;
  absoluteTitle?: boolean;
  image?: string;
  imageAlt?: string;
}): Metadata {
  const index = input.index !== false;
  const bareTitle = input.absoluteTitle || input.title === SITE_NAME;
  const shareTitle = input.heading ?? input.title;
  const imageAlt = input.imageAlt ?? shareTitle;
  const imageUrl = absoluteAsset(input.image ?? shareImagePath(input.locale));
  const shareImage = {
    url: imageUrl,
    alt: imageAlt,
    width: SHARE_WIDTH,
    height: SHARE_HEIGHT,
    type: 'image/png' as const,
  };
  const canonical = absoluteUrl(input.locale, input.path);
  return {
    title: bareTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: {
      canonical,
      languages: languageAlternates(input.path),
    },
    robots: index
      ? { index: true, follow: true, 'max-image-preview': 'large' }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: ogLocale(input.locale),
      alternateLocale: input.locale === 'zh' ? ['en_US'] : ['zh_CN'],
      siteName: SITE_NAME,
      title: shareTitle,
      description: input.description,
      url: canonical,
      images: [shareImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description: input.description,
      images: [{ url: imageUrl, alt: imageAlt, width: SHARE_WIDTH, height: SHARE_HEIGHT }],
    },
  };
}
