import { JsonLd } from '@/components/JsonLd';
import { SharePage } from '@/components/SharePage';
import { localePath, messagesFor, type Locale } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/seo';
import { TransitionLink } from './TransitionLink';

export function PlayAbout({
  name,
  locale,
  path,
  description,
  related = [],
}: {
  name: string;
  locale: Locale;
  path: string;
  description?: string;
  related?: { href: string; name: string }[];
}) {
  const messages = messagesFor(locale);
  const other: Locale = locale === 'zh' ? 'en' : 'zh';
  const pageUrl = absoluteUrl(locale, path);
  return (
    <section className="play-about">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: messages.breadcrumbHome,
              item: absoluteUrl(locale, '/'),
            },
            {
              '@type': 'ListItem',
              position: 2,
              name,
              item: pageUrl,
            },
          ],
        }}
      />
      <nav className="play-crumbs" aria-label={messages.breadcrumbLabel}>
        <ol>
          <li>
            <TransitionLink href={localePath(locale, '/')}>{messages.breadcrumbHome}</TransitionLink>
          </li>
          <li aria-current="page">{name}</li>
        </ol>
      </nav>
      <h2>{messages.playAboutTitle}</h2>
      <p>{description || messages.playAbout(name)}</p>
      {related.length ? (
        <>
          <h3>{messages.related}</h3>
          <p className="play-about-links">
            {related.map((item) => (
              <TransitionLink key={item.href} href={item.href}>{item.name}</TransitionLink>
            ))}
          </p>
        </>
      ) : null}
      <h3>{messages.playControls}</h3>
      <p>{messages.keyboardHelp}</p>
      <p>{messages.gamepadHelp}</p>
      <p className="play-about-links">
        <TransitionLink href={localePath(locale, '/')}>{messages.backToLibrary}</TransitionLink>
        <TransitionLink href={localePath(other, path)} hrefLang={other === 'zh' ? 'zh-CN' : 'en'}>
          {messages.playOtherLanguage}
        </TransitionLink>
      </p>
      <SharePage url={pageUrl} title={name} />
    </section>
  );
}
