'use client';

import { useI18n } from '@/app/providers';
import { localePath } from '@/lib/i18n';
import { TransitionLink } from './TransitionLink';

export function SiteFooter() {
  const { locale, m } = useI18n();
  return (
    <footer className="site-footer">
      <TransitionLink href={localePath(locale, '/privacy')}>{m.privacy}</TransitionLink>
      <TransitionLink href={localePath(locale, '/terms')}>{m.terms}</TransitionLink>
      <TransitionLink href={localePath(locale, '/copyright')}>{m.copyrightNotice}</TransitionLink>
    </footer>
  );
}
