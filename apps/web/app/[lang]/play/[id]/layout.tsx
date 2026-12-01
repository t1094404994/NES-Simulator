import { gamePublicPath, gameTitle } from '@nes/shared';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchGame } from '@/lib/games';
import { messagesFor, resolveLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';

export const revalidate = 300;

type PlayLayoutProps = {
  children: ReactNode;
  params: Promise<{ lang: string; id: string }>;
};

export async function generateMetadata({ params }: PlayLayoutProps): Promise<Metadata> {
  const { lang, id } = await params;
  const locale = resolveLocale(lang);
  const messages = messagesFor(locale);
  try {
    const game = await fetchGame(id);
    if (!game) {
      return pageMeta({
        title: messages.gameNotFoundTitle,
        description: messages.gameNotFoundDescription,
        path: `/play/${id}`,
        locale,
        index: false,
      });
    }
    const name = gameTitle(game, locale);
    return pageMeta({
      title: name,
      description: messages.playDescription(name),
      path: gamePublicPath(game),
      locale,
      image: game.coverUrl,
      imageAlt: name,
    });
  } catch {
    return pageMeta({
      title: messages.gameFallbackTitle,
      description: messages.playGeneric,
      path: `/play/${id}`,
      locale,
    });
  }
}

export default function PlayLayout({ children }: { children: ReactNode }) {
  return children;
}
