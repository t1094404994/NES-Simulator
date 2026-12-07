import { gamePublicPath, gameTitle } from '@nes/shared';
import { Button, Flex, Heading, Text } from '@radix-ui/themes';
import type { Metadata } from 'next';
import Link from 'next/link';
import { GameCard } from '@/components/GameCard';
import { JsonLd } from '@/components/JsonLd';
import { WarmEmulator } from '@/components/WarmEmulator';
import { API_BASE } from '@/lib/api';
import { fetchGames } from '@/lib/games';
import { htmlLang, localePath, messagesFor, resolveLocale } from '@/lib/i18n';
import { absoluteUrl, pageMeta } from '@/lib/seo';

export const revalidate = 300;

type HomePageProps = {
  params: Promise<{ lang: string }>;
};

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  return pageMeta({
    title: messages.homeTitle,
    description: messages.siteDescription,
    path: '/',
    locale,
    absoluteTitle: true,
  });
}

export default async function HomePage({ params }: HomePageProps) {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  const games = await fetchGames();
  const list = games ?? [];
  const homeUrl = absoluteUrl(locale, '/');

  return (
    <Flex className="page-shell" direction="column" gap="4" p="4">
      <WarmEmulator />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: messages.gameListName,
          description: messages.siteDescription,
          url: homeUrl,
          inLanguage: htmlLang(locale),
          numberOfItems: list.length,
          itemListElement: list.map((game, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: gameTitle(game, locale),
            url: absoluteUrl(locale, gamePublicPath(game)),
          })),
        }}
      />
      <Heading size="6" as="h1">{messages.homeTitle}</Heading>
      <Text color="gray">{messages.homeLead}</Text>
      <Flex justify="between" align="center">
        <Heading size="4" as="h2">{messages.gameList}</Heading>
        <Button asChild>
          <Link href={localePath(locale, '/play/local')}>{messages.pickLocalRom}</Link>
        </Button>
      </Flex>
      {games === null ? <Text color="red">{messages.gameListFailed(API_BASE)}</Text> : null}
      {games !== null && games.length === 0 ? <Text color="gray">{messages.noGames}</Text> : null}
      <div className="game-grid">
        {list.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </Flex>
  );
}
