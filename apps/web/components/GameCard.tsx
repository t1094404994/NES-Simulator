'use client';

import { gamePublicPath, gameTitle } from '@nes/shared';
import { Heading } from '@radix-ui/themes';
import { useEffect, useRef, type CSSProperties } from 'react';
import { useI18n } from '@/app/providers';
import { coverSrc, type GameItem } from '@/lib/api';
import { localePath } from '@/lib/i18n';
import { loadRom, prefetchEmulator, rememberGame } from '@/lib/playCache';
import { GameCover } from './GameCover';
import { TransitionLink } from './TransitionLink';

function warm(game: GameItem) {
  rememberGame(game);
  prefetchEmulator();
  void loadRom(game.id);
}

export function GameCard({
  game,
  index,
  recent = false,
  favorite = false,
  onFavorite,
}: {
  game: GameItem;
  index: number;
  recent?: boolean;
  favorite?: boolean;
  onFavorite?: () => void;
}) {
  const { locale, m } = useI18n();
  const title = gameTitle(game, locale);
  const transitionName = recent ? undefined : `game-cover-${game.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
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
    <TransitionLink
      ref={ref}
      href={localePath(locale, gamePublicPath(game))}
      className={`game-card${recent ? ' game-card-recent' : ''}`}
      style={{ '--card-index': Math.min(index, 7) } as CSSProperties}
      onPointerEnter={() => warm(game)}
      onPointerDown={() => warm(game)}
      onFocus={() => warm(game)}
    >
      <span className="game-cover-wrap">
        <GameCover
          src={coverSrc(game.coverUrl)}
          title={title}
          transitionName={transitionName}
        />
        <span className="game-card-shade" />
        {onFavorite ? (
          <button
            type="button"
            className="game-favorite"
            aria-pressed={favorite}
            aria-label={m.favorite}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onFavorite();
            }}
          >
            {favorite ? '♥' : '♡'}
          </button>
        ) : null}
        <span className="game-play">
          <span className="game-play-icon" aria-hidden="true">▶</span>
          {m.instantPlay}
        </span>
      </span>
      <span className="game-card-copy">
        <Heading className="game-title" as="h3" size="3">{title}</Heading>
        <span className="game-card-label">NES / Famicom</span>
      </span>
    </TransitionLink>
  );
}
