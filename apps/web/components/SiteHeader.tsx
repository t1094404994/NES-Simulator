'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type CSSProperties, type ReactNode } from 'react';
import { localePath, stripLocale, type Locale } from '@/lib/i18n';
import { useI18n } from '@/app/providers';
import { HardLink } from './HardLink';
import { TransitionLink } from './TransitionLink';

function Logo() {
  return (
    <>
      <img src="/icon.svg" alt="NES Simulator" width={28} height={28} />
      <span className="brand-name">NES Simulator</span>
    </>
  );
}

function NavLink({ href, reload, children, style, current, className }: {
  href: string;
  reload: boolean;
  children: ReactNode;
  style?: CSSProperties;
  current?: boolean;
  className?: string;
}) {
  const stateClass = current === undefined ? undefined : current ? 'lang-link is-current' : 'lang-link';
  const classes = [className, stateClass].filter(Boolean).join(' ') || undefined;
  if (reload) {
    return <HardLink href={href} style={style} current={current} className={classes}>{children}</HardLink>;
  }
  return (
    <TransitionLink href={href} style={style} aria-current={current ? 'page' : undefined} className={classes}>
      {children}
    </TransitionLink>
  );
}

function LangSwitch({ reload }: { reload: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { locale, m } = useI18n();
  const bare = stripLocale(pathname);
  const query = search.toString();
  const hrefFor = (target: Locale) => {
    const path = localePath(target, bare);
    return query ? `${path}?${query}` : path;
  };
  return (
    <span className="lang-switch">
      <NavLink href={hrefFor('zh')} reload={reload} current={locale === 'zh'}>{m.chinese}</NavLink>
      <NavLink href={hrefFor('en')} reload={reload} current={locale === 'en'}>{m.english}</NavLink>
    </span>
  );
}

export function LanguageSwitch({ reload = false }: { reload?: boolean }) {
  return (
    <Suspense fallback={null}>
      <LangSwitch reload={reload} />
    </Suspense>
  );
}

export function SiteHeader({ reload = false }: { reload?: boolean }) {
  const { locale, m } = useI18n();
  return (
    <header className="site-header">
      <NavLink href={localePath(locale, '/')} reload={reload} className="site-brand">
        <Logo />
      </NavLink>
      <nav className="header-nav" aria-label={m.primaryNav}>
        <NavLink href={localePath(locale, '/#library')} reload={reload}>{m.gameList}</NavLink>
        <LanguageSwitch reload={reload} />
        <NavLink href={localePath(locale, '/account')} reload={reload}>{m.account}</NavLink>
        <NavLink href={localePath(locale, '/play/local')} reload={reload}>
          <span className="header-rom-link">{m.localRom}</span>
        </NavLink>
      </nav>
    </header>
  );
}
