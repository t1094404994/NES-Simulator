import Link from 'next/link';
import { localePath, messagesFor, type Locale } from '@/lib/i18n';

export function PlayAbout({
  name,
  locale,
  path,
}: {
  name: string;
  locale: Locale;
  path: string;
}) {
  const messages = messagesFor(locale);
  const other: Locale = locale === 'zh' ? 'en' : 'zh';
  return (
    <section className="play-about">
      <h2>{name}</h2>
      <p>{messages.playAbout(name)}</p>
      <h3>{messages.playControls}</h3>
      <p>{messages.keyboardHelp}</p>
      <p>{messages.gamepadHelp}</p>
      <p className="play-about-links">
        <Link href={localePath(locale, '/')}>{messages.backToLibrary}</Link>
        <Link href={localePath(other, path)} hrefLang={other === 'zh' ? 'zh-CN' : 'en'}>
          {messages.playOtherLanguage}
        </Link>
      </p>
    </section>
  );
}
