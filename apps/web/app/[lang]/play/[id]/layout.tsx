import { gamePublicPath, gameTitle, type GameItem } from '@nes/shared';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { fetchGame } from '@/lib/games';
import { localePath, messagesFor, resolveLocale } from '@/lib/i18n';
import { pageMeta, shareImagePath } from '@/lib/seo';

export const revalidate = 300;

type PlayLayoutProps = {
  children: ReactNode;
  params: Promise<{ lang: string; id: string }>;
};

export async function generateMetadata({ params }: PlayLayoutProps): Promise<Metadata> {
  const { lang, id } = await params;
  const locale = resolveLocale(lang);
  const messages = messagesFor(locale);
  let game: GameItem | null;
  try {
    game = await fetchGame(id);
  } catch {
    return {
      title: messages.gameFallbackTitle,
      description: messages.playGeneric,
      robots: { index: false, follow: false },
    };
  }
  if (!game) {
    return {
      title: messages.pageNotFoundTitle,
      description: messages.pageNotFoundDescription,
      robots: { index: false, follow: false },
    };
  }
  const name = gameTitle(game, locale);
  return pageMeta({
    title: name,
    description: messages.playAbout(name),
    path: gamePublicPath(game),
    locale,
    image: shareImagePath(locale, { game: game.slug || game.id }),
    imageAlt: name,
  });
}

export default async function PlayLayout({ children, params }: PlayLayoutProps) {
  const { lang, id } = await params;
  const locale = resolveLocale(lang);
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
  return children;
}
