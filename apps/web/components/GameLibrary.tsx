'use client';

import { Button, Heading, Text } from '@radix-ui/themes';
import { useEffect, useMemo, useState } from 'react';
import { gameTitle } from '@nes/shared';
import { useI18n } from '@/app/providers';
import type { GameItem } from '@/lib/api';
import { localePath } from '@/lib/i18n';
import {
  readLibraryPreferences,
  readRecentGames,
  writeLibraryPreferences,
  type LibrarySort,
  type LibraryView,
} from '@/lib/uiPreferences';
import { GameCard } from './GameCard';
import { TransitionLink } from './TransitionLink';

export function GameLibrary({ games }: { games: GameItem[] }) {
  const { locale, m } = useI18n();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<LibrarySort>('recent');
  const [view, setView] = useState<LibraryView>('comfortable');
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [preferenceError, setPreferenceError] = useState('');

  useEffect(() => {
    try {
      const preferences = readLibraryPreferences(window.localStorage);
      setSort(preferences.sort);
      setView(preferences.view);
      setRecentIds(readRecentGames(window.localStorage));
    } catch {
      setPreferenceError(m.preferenceFailed);
    }
  }, [m.preferenceFailed]);

  function savePreferences(nextSort = sort, nextView = view) {
    try {
      writeLibraryPreferences(window.localStorage, { sort: nextSort, view: nextView });
      setPreferenceError('');
    } catch {
      setPreferenceError(m.preferenceFailed);
    }
  }

  const recent = useMemo(() => {
    const byId = new Map(games.map((game) => [game.id, game]));
    return recentIds.map((id) => byId.get(id)).filter((game): game is GameItem => Boolean(game));
  }, [games, recentIds]);

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const next = games.filter((game) => {
      if (!normalized) return true;
      const names = `${game.title} ${game.titleZh} ${game.titleEn}`.toLocaleLowerCase();
      return names.includes(normalized);
    });
    if (sort === 'title') {
      next.sort((left, right) => gameTitle(left, locale).localeCompare(gameTitle(right, locale)));
    }
    return next;
  }, [games, locale, query, sort]);

  return (
    <>
      {recent.length ? (
        <section className="recent-section" aria-labelledby="recent-title">
          <div className="section-heading compact-heading">
            <div>
              <span className="eyebrow">{m.lastPlayed}</span>
              <Heading id="recent-title" size="5" as="h2">{m.continuePlaying}</Heading>
            </div>
          </div>
          <div className="recent-grid">
            {recent.slice(0, 3).map((game, index) => (
              <GameCard key={game.id} game={game} index={index} recent />
            ))}
          </div>
        </section>
      ) : null}
      <section id="library" className="library-section" aria-labelledby="library-title">
        <div className="section-heading library-heading">
          <div>
            <span className="eyebrow">{m.gameCount(visible.length)}</span>
            <Heading id="library-title" size="6" as="h2">{m.gameList}</Heading>
          </div>
          <Button asChild variant="soft" color="gray">
            <TransitionLink href={localePath(locale, '/play/local')}>{m.pickLocalRom}</TransitionLink>
          </Button>
        </div>
        <div className="library-toolbar" role="search">
          <label className="library-search">
            <span className="sr-only">{m.searchGames}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={m.searchPlaceholder}
              type="search"
            />
          </label>
          <div className="library-toolbar-actions">
            <label className="toolbar-select">
              <span>{m.sortBy}</span>
              <select
                value={sort}
                onChange={(event) => {
                  const next = event.target.value as LibrarySort;
                  setSort(next);
                  savePreferences(next, view);
                }}
              >
                <option value="recent">{m.sortRecent}</option>
                <option value="title">{m.sortTitle}</option>
              </select>
            </label>
            <div className="view-toggle" aria-label={m.libraryView}>
              <button
                type="button"
                className={view === 'comfortable' ? 'is-active' : ''}
                aria-pressed={view === 'comfortable'}
                onClick={() => {
                  setView('comfortable');
                  savePreferences(sort, 'comfortable');
                }}
              >
                {m.viewComfortable}
              </button>
              <button
                type="button"
                className={view === 'compact' ? 'is-active' : ''}
                aria-pressed={view === 'compact'}
                onClick={() => {
                  setView('compact');
                  savePreferences(sort, 'compact');
                }}
              >
                {m.viewCompact}
              </button>
            </div>
          </div>
        </div>
        {preferenceError ? <Text className="preference-error" color="red" size="2">{preferenceError}</Text> : null}
        {visible.length ? (
          <div className={`game-grid game-grid-${view}`}>
            {visible.map((game, index) => (
              <GameCard key={game.id} game={game} index={index} />
            ))}
          </div>
        ) : (
          <div className="library-empty">
            <Text size="4">{m.noSearchResults}</Text>
            <Button variant="soft" onClick={() => setQuery('')}>{m.clearSearch}</Button>
          </div>
        )}
      </section>
    </>
  );
}
