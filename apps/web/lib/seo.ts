import type { Metadata } from 'next';
import { localePath, ogLocale, type Locale } from '@/lib/i18n';

export const SITE_NAME = 'NES Simulator';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.nes-simulator.com';
export const DEFAULT_SHARE_IMAGE = '/og.png';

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

export function pageMeta(input: {
  title: string;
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
  const fullTitle = bareTitle ? input.title : `${input.title} · ${SITE_NAME}`;
  const image = input.image ?? DEFAULT_SHARE_IMAGE;
  const imageAlt = input.imageAlt ?? input.title;
  const shareImage = image === DEFAULT_SHARE_IMAGE
    ? { url: image, alt: imageAlt, width: 1200, height: 630, type: 'image/png' as const }
    : { url: image, alt: imageAlt };
  const canonical = absoluteUrl(input.locale, input.path);
  return {
    title: bareTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: {
      canonical,
      languages: languageAlternates(input.path),
    },
    robots: index
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: ogLocale(input.locale),
      alternateLocale: input.locale === 'zh' ? ['en_US'] : ['zh_CN'],
      siteName: SITE_NAME,
      title: fullTitle,
      description: input.description,
      url: canonical,
      images: [shareImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: input.description,
      images: [image],
    },
  };
}
