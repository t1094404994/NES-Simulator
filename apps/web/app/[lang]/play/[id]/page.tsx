import { gamePublicPath, gameTitle } from '@nes/shared';
import { permanentRedirect } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { coverSrc } from '@/lib/api';
import { fetchGame } from '@/lib/games';
import { localePath, messagesFor, resolveLocale } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/seo';
import { PlayClient } from './PlayClient';

export const revalidate = 300;

type PlayPageProps = {
  params: Promise<{ lang: string; id: string }>;
};

export default async function PlayPage({ params }: PlayPageProps) {
  const { lang, id } = await params;
  const locale = resolveLocale(lang);
  const messages = messagesFor(locale);
  let game = null;
  try {
    game = await fetchGame(id);
  } catch {
    game = null;
  }
  if (game?.slug && id !== game.slug) {
    permanentRedirect(localePath(locale, gamePublicPath(game)));
  }
  const name = game ? gameTitle(game, locale) : '';
  const description = game ? messages.playDescription(name) : messages.playGeneric;

  return (
    <>
      {game ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'VideoGame',
            name,
            description,
            url: absoluteUrl(locale, gamePublicPath(game)),
            image: coverSrc(game.coverUrl),
            applicationCategory: 'Game',
            operatingSystem: 'Web',
            inLanguage: locale === 'zh' ? 'zh-CN' : 'en',
          }}
        />
      ) : null}
      <PlayClient initialGame={game} />
    </>
  );
}
