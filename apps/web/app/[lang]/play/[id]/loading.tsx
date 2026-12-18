'use client';

import { gamePublicPath, gameTitle } from '@nes/shared';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/app/providers';
import { PlayShell } from '@/components/PlayShell';
import { stripLocale } from '@/lib/i18n';
import { coverSrc } from '@/lib/api';
import { peekGame } from '@/lib/playCache';
import { absoluteUrl } from '@/lib/seo';

function playId(pathname: string): string {
  const parts = stripLocale(pathname).split('/').filter(Boolean);
  if (parts[0] !== 'play' || !parts[1] || parts[1] === 'local') {
    return '';
  }
  return parts[1];
}

export default function PlayLoading() {
  const pathname = usePathname();
  const id = playId(pathname);
  const { locale } = useI18n();
  const routePath = stripLocale(pathname);
  const [sharePath, setSharePath] = useState(routePath);
  const shareUrl = absoluteUrl(locale, sharePath);
  const [title, setTitle] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    const known = id ? peekGame(id) : null;
    setSharePath(known ? gamePublicPath(known) : routePath);
    if (!known) {
      return;
    }
    setTitle(gameTitle(known, locale));
    setCoverUrl(coverSrc(known.coverUrl));
  }, [id, locale, routePath]);

  return <PlayShell title={title} shareUrl={shareUrl} coverUrl={coverUrl} />;
}
