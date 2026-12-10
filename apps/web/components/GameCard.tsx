'use client';

import { gamePublicPath, gameTitle } from '@nes/shared';
import { Heading } from '@radix-ui/themes';
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { useI18n } from '@/app/providers';
import { coverSrc, type GameItem } from '@/lib/api';
import { localePath } from '@/lib/i18n';
import { loadRom, prefetchEmulator, rememberGame } from '@/lib/playCache';

function warm(game: GameItem) {
  rememberGame(game);
  prefetchEmulator();
  void loadRom(game.id);
}

export function GameCard({ game, index }: { game: GameItem; index: number }) {
  const { locale, m } = useI18n();
  const title = gameTitle(game, locale);
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        warm(game);
      }
    }, { rootMargin: '240px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [game]);

  return (
    <Link
      ref={ref}
      href={localePath(locale, gamePublicPath(game))}
      className="game-card"
      style={{ '--card-index': Math.min(index, 7) } as CSSProperties}
      onPointerEnter={() => warm(game)}
      onPointerDown={() => warm(game)}
      onFocus={() => warm(game)}
    >
      <span className="game-cover-wrap">
        <img className="cover" src={coverSrc(game.coverUrl)} alt={title} />
        <span className="game-card-shade" />
        <span className="game-play">
          <span className="game-play-icon" aria-hidden="true">▶</span>
          {m.instantPlay}
        </span>
      </span>
      <span className="game-card-copy">
        <Heading className="game-title" as="h2" size="3">{title}</Heading>
        <span className="game-card-label">NES / Famicom</span>
      </span>
    </Link>
  );
}
