import '@radix-ui/themes/styles.css';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { JsonLd } from '@/components/JsonLd';
import { htmlLang, isLocale, messagesFor, resolveLocale } from '@/lib/i18n';
import { SITE_NAME, SITE_URL, WEBSITE_ID } from '@/lib/seo';
import { TrackVisit } from '@/components/TrackVisit';
import { Providers } from '../providers';
import '../globals.css';

type LangLayoutProps = {
  children: ReactNode;
  params: Promise<{ lang: string }>;
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#111111',
};

export async function generateMetadata({ params }: LangLayoutProps): Promise<Metadata> {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    keywords: messages.keywords,
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '48x48' },
        { url: '/icon.svg', type: 'image/svg+xml' },
      ],
      apple: [{ url: '/apple-icon', type: 'image/png' }],
    },
    title: {
      default: messages.homeTitle,
      template: `%s · ${SITE_NAME}`,
    },
    description: messages.siteDescription,
  };
}

export default async function LangLayout({ children, params }: LangLayoutProps) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }
  const messages = messagesFor(lang);
  return (
    <html lang={htmlLang(lang)}>
      <body>
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            '@id': WEBSITE_ID,
            name: SITE_NAME,
            url: SITE_URL,
            description: messages.siteDescription,
            inLanguage: ['zh-CN', 'en'],
          }}
        />
        <Providers locale={lang}>
          <TrackVisit />
          {children}
        </Providers>
      </body>
    </html>
  );
}
