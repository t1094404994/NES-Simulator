import { gamePublicPath, gameTitle } from '@nes/shared';
import { notFound, permanentRedirect } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { PlayAbout } from '@/components/PlayAbout';
import { coverSrc, type GameItem } from '@/lib/api';
import { fetchGame } from '@/lib/games';
import { localePath, messagesFor, resolveLocale } from '@/lib/i18n';
import { absoluteUrl, WEBSITE_ID } from '@/lib/seo';
import { PlayClient } from './PlayClient';

export const revalidate = 300;

type PlayPageProps = {
  params: Promise<{ lang: string; id: string }>;
};

export default async function PlayPage({ params }: PlayPageProps) {
  const { lang, id } = await params;
  const locale = resolveLocale(lang);
  const messages = messagesFor(locale);
  let game: GameItem | null | undefined;
  try {
    game = await fetchGame(id);
  } catch {
    game = undefined;
  }
  if (game === null) {
    notFound();
  }
  if (game?.slug && id !== game.slug) {
    permanentRedirect(localePath(locale, gamePublicPath(game)));
  }
  const name = game ? gameTitle(game, locale) : '';
  const description = game ? messages.playAbout(name) : messages.playGeneric;
  const path = game ? gamePublicPath(game) : '';

  return (
    <>
      {game ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'VideoGame',
            name,
            description,
            url: absoluteUrl(locale, path),
            image: coverSrc(game.coverUrl),
            gamePlatform: 'NES',
            playMode: 'SinglePlayer',
            applicationCategory: 'Game',
            operatingSystem: 'Web',
            inLanguage: locale === 'zh' ? 'zh-CN' : 'en',
            isPartOf: { '@id': WEBSITE_ID },
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          }}
        />
      ) : null}
      <PlayClient initialGame={game ?? null} />
      {game ? <PlayAbout name={name} locale={locale} path={path} /> : null}
    </>
  );
}
