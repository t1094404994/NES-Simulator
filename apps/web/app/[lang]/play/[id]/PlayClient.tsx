'use client';

import { gamePublicPath, gameTitle } from '@nes/shared';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Emulator } from '@/components/Emulator';
import { PlayShell } from '@/components/PlayShell';
import { api, coverSrc, type GameItem } from '@/lib/api';
import { loadRom, peekGame, peekRom, rememberGame } from '@/lib/playCache';
import { trackEvent } from '@/lib/track';
import { errorHref, readRomError } from '@/lib/rom';
import { useI18n } from '@/app/providers';
import { absoluteUrl } from '@/lib/seo';
import { rememberRecentGame } from '@/lib/uiPreferences';

function loadMessage(err: unknown): string {
  if (err instanceof Error) {
    if (!err.message || err.message === 'Failed to fetch') {
      return 'SERVER_UNREACHABLE';
    }
    return err.message;
  }
  return 'LOAD_FAILED';
}

export function PlayClient({ initialGame }: { initialGame: GameItem | null }) {
  const params = useParams<{ id: string }>();
  const routeKey = params.id;
  const router = useRouter();
  const { locale } = useI18n();
  const [rom, setRom] = useState<ArrayBuffer | null>(null);
  const [title, setTitle] = useState(initialGame ? gameTitle(initialGame, locale) : '');
  const [coverUrl, setCoverUrl] = useState<string | null>(initialGame?.coverUrl ? coverSrc(initialGame.coverUrl) : null);
  const trackedPlay = useRef('');
  const game = initialGame ?? peekGame(routeKey);
  const coverTransitionName = game
    ? `game-cover-${game.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`
    : undefined;
  const [sharePath, setSharePath] = useState(initialGame ? gamePublicPath(initialGame) : `/play/${routeKey}`);
  const shareUrl = absoluteUrl(locale, sharePath);

  useEffect(() => {
    let cancel = false;
    const knownGame = initialGame ?? peekGame(routeKey);
    setSharePath(knownGame ? gamePublicPath(knownGame) : `/play/${routeKey}`);
    if (knownGame) {
      rememberGame(knownGame);
      setTitle(gameTitle(knownGame, locale));
      if (knownGame.coverUrl) {
        setCoverUrl(coverSrc(knownGame.coverUrl));
      }
    }
    const cached = knownGame ? peekRom(knownGame.id) : null;
    if (cached) {
      const problem = readRomError(cached);
      if (problem) {
        router.replace(errorHref(locale, problem));
        return;
      }
      setRom(cached);
    } else {
      setRom(null);
    }
    (async () => {
      const game = initialGame ?? await fetch(api.game(routeKey)).then(async (response) => {
        if (!response.ok) {
          throw new Error('GAME_NOT_FOUND');
        }
        return response.json() as Promise<GameItem>;
      });
      const buffer = peekRom(game.id) ?? await loadRom(game.id);
      const problem = readRomError(buffer);
      if (problem) {
        throw new Error(problem);
      }
      if (!cancel) {
        rememberGame(game);
        setSharePath(gamePublicPath(game));
        try {
          rememberRecentGame(window.localStorage, game.id);
        } catch {
          // Recent play history is a best-effort local convenience.
        }
        setTitle(gameTitle(game, locale));
        if (game.coverUrl) {
          setCoverUrl(coverSrc(game.coverUrl));
        }
        setRom(buffer);
        if (trackedPlay.current !== game.id) {
          trackedPlay.current = game.id;
          void trackEvent(api.trackPlay(), { gameId: game.id }).catch(() => {});
        }
      }
    })().catch((err: unknown) => {
      if (!cancel) {
        router.replace(errorHref(locale, loadMessage(err)));
      }
    });
    return () => {
      cancel = true;
    };
  }, [routeKey, initialGame, locale, router]);

  if (!rom) {
    return <PlayShell title={title} shareUrl={shareUrl} coverUrl={coverUrl} />;
  }
  return (
    <Emulator
      rom={rom}
      title={title || 'NES'}
      shareUrl={shareUrl}
      coverUrl={coverUrl}
      onError={(message) => router.replace(errorHref(locale, message))}
      coverTransitionName={coverTransitionName}
    />
  );
}
