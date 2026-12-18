import { gamePublicPath, gameTitle } from '@nes/shared';
import { Button, Flex, Heading, Text } from '@radix-ui/themes';
import type { Metadata } from 'next';
import { GameLibrary } from '@/components/GameLibrary';
import { TransitionLink } from '@/components/TransitionLink';
import { JsonLd } from '@/components/JsonLd';
import { WarmEmulator } from '@/components/WarmEmulator';
import { API_BASE } from '@/lib/api';
import { fetchGames } from '@/lib/games';
import { htmlLang, localePath, messagesFor, resolveLocale } from '@/lib/i18n';
import { absoluteUrl, pageMeta, shareImagePath } from '@/lib/seo';
import { SharePage } from '@/components/SharePage';

export const revalidate = 300;

type HomePageProps = {
  params: Promise<{ lang: string }>;
};

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  return pageMeta({
    title: messages.homeTitle,
    heading: messages.homeHeading,
    description: messages.siteDescription,
    path: '/',
    locale,
    absoluteTitle: true,
    image: shareImagePath(locale),
    imageAlt: messages.homeHeading,
  });
}

export default async function HomePage({ params }: HomePageProps) {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  const games = await fetchGames();
  const list = games ?? [];
  const homeUrl = absoluteUrl(locale, '/');

  return (
    <main className="page-shell home-page">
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
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <span className="eyebrow">{messages.homeEyebrow}</span>
          <Heading id="home-title" className="hero-title" size="9" as="h1">
            {messages.homeHeading}
          </Heading>
          <p className="hero-subtitle">{messages.heroTitle}</p>
          <Text className="hero-lead" size="4" color="gray">{messages.homeLead}</Text>
          <Flex className="hero-actions" gap="3" wrap="wrap">
            <Button className="primary-action" asChild size="3">
              <a href="#library">{messages.browseGames}</a>
            </Button>
            <Button className="secondary-action" asChild size="3" variant="soft">
              <TransitionLink href={localePath(locale, '/play/local')}>{messages.pickLocalRom}</TransitionLink>
            </Button>
            <SharePage url={homeUrl} title={messages.homeHeading} />
          </Flex>
          <div className="hero-meta">
            <span>{messages.browserReady}</span>
            <span aria-hidden="true" />
            <span>{messages.gameCount(list.length)}</span>
          </div>
        </div>
        <div className="hero-console" aria-hidden="true">
          <div className="console-screen">
            <div className="console-scanlines" />
            <img src="/icon.svg" alt="" width={72} height={72} />
            <span>NES</span>
            <strong>{messages.instantPlay}</strong>
          </div>
          <div className="console-controls">
            <span className="console-dpad"><i /><i /><i /><i /></span>
            <span className="console-system"><i /><i /></span>
            <span className="console-actions"><i>A</i><i>B</i></span>
          </div>
        </div>
      </section>
      <GameLibrary games={list} />
      <section className="home-faq" aria-labelledby="faq-title">
        <Heading id="faq-title" as="h2" size="6">{messages.faqTitle}</Heading>
        <div className="faq-list">
          {messages.faq.map((item) => (
            <section key={item.question}>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </section>
          ))}
        </div>
      </section>
      {games === null ? <Text color="red">{messages.gameListFailed(API_BASE)}</Text> : null}
      {games !== null && games.length === 0 ? <Text color="gray">{messages.noGames}</Text> : null}
    </main>
  );
}
