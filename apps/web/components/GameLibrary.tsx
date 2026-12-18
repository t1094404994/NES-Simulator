'use client';

import { Button, Heading, Text } from '@radix-ui/themes';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/app/providers';
import { api, type GameItem } from '@/lib/api';
import { localePath } from '@/lib/i18n';
import { pullFavorites, pushFavorites, readFavorites, writeFavorites } from '@/lib/player';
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
  const [catalog, setCatalog] = useState(games);
  const [category, setCategory] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(games.length);
  const [preferenceError, setPreferenceError] = useState('');

  useEffect(() => {
    try {
      const preferences = readLibraryPreferences(window.localStorage);
      setSort(preferences.sort);
      setView(preferences.view);
      setRecentIds(readRecentGames(window.localStorage));
      setFavoriteIds(readFavorites(window.localStorage));
      const params = new URLSearchParams(window.location.search);
      if (params.get('q')) setQuery(params.get('q') || '');
      if (params.get('category')) setCategory(params.get('category') || '');
    } catch {
      setPreferenceError(m.preferenceFailed);
    }
    void pullFavorites().then((remote) => {
      if (!remote) return;
      setFavoriteIds(remote);
      writeFavorites(window.localStorage, remote);
    });
  }, [m.preferenceFailed]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    params.set('page', '1');
    params.set('pageSize', String(page * 48));
    const url = `${api.games()}?${params}`;
    const handle = window.setTimeout(() => {
      void fetch(url)
        .then(async (response) => {
          if (!response.ok) return;
          const next = await response.json() as GameItem[];
          setCatalog(next);
          setTotal(Number(response.headers.get('X-Total-Count') || next.length));
        })
        .catch(() => undefined);
      const share = new URLSearchParams();
      if (query.trim()) share.set('q', query.trim());
      if (category) share.set('category', category);
      if (sort !== 'recent') share.set('sort', sort);
      const search = share.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [category, page, query, sort]);

  function savePreferences(nextSort = sort, nextView = view) {
    try {
      writeLibraryPreferences(window.localStorage, { sort: nextSort, view: nextView });
      setPreferenceError('');
    } catch {
      setPreferenceError(m.preferenceFailed);
    }
  }

  const recent = useMemo(() => {
    const byId = new Map(catalog.map((game) => [game.id, game]));
    return recentIds.map((id) => byId.get(id)).filter((game): game is GameItem => Boolean(game));
  }, [catalog, recentIds]);

  const categories = useMemo(
    () => [...new Set(games.map((game) => game.category).filter(Boolean))].sort(),
    [games],
  );
  const featured = useMemo(() => games.filter((game) => game.featured).slice(0, 6), [games]);
  const visible = useMemo(
    () => (favoritesOnly ? catalog.filter((game) => favoriteIds.includes(game.id)) : catalog),
    [catalog, favoriteIds, favoritesOnly],
  );

  function toggleFavorite(id: string) {
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((item) => item !== id)
      : [id, ...favoriteIds];
    setFavoriteIds(next);
    writeFavorites(window.localStorage, next);
    void pushFavorites(next);
  }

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
      {featured.length && !query && !category ? (
        <section className="recent-section" aria-label={m.featured}>
          <div className="section-heading compact-heading">
            <Heading size="5" as="h2">{m.featured}</Heading>
          </div>
          <div className="recent-grid">
            {featured.map((game, index) => (
              <GameCard
                key={game.id}
                game={game}
                index={index}
                recent
                favorite={favoriteIds.includes(game.id)}
                onFavorite={() => toggleFavorite(game.id)}
              />
            ))}
          </div>
        </section>
      ) : null}
      <section id="library" className="library-section" aria-labelledby="library-title">
        <div className="section-heading library-heading">
          <div>
            <span className="eyebrow">{m.gameCount(total)}</span>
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
                <option value="popular">{m.sortPopular}</option>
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
        <div className="view-toggle library-filters">
          <button type="button" className={!category && !favoritesOnly ? 'is-active' : ''} onClick={() => { setCategory(''); setFavoritesOnly(false); setPage(1); }}>{m.categoryAll}</button>
          <button type="button" className={favoritesOnly ? 'is-active' : ''} onClick={() => setFavoritesOnly((value) => !value)}>{m.favorite}</button>
          {categories.map((item) => (
            <button key={item} type="button" className={category === item ? 'is-active' : ''} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>
          ))}
        </div>
        {preferenceError ? <Text className="preference-error" color="red" size="2">{preferenceError}</Text> : null}
        {visible.length ? (
          <div className={`game-grid game-grid-${view}`}>
            {visible.map((game, index) => (
              <GameCard
                key={game.id}
                game={game}
                index={index}
                favorite={favoriteIds.includes(game.id)}
                onFavorite={() => toggleFavorite(game.id)}
              />
            ))}
          </div>
        ) : (
          <div className="library-empty">
            <Text size="4">{m.noSearchResults}</Text>
            <Button variant="soft" onClick={() => { setQuery(''); setCategory(''); setFavoritesOnly(false); }}>{m.clearSearch}</Button>
          </div>
        )}
        {page * 48 < total ? (
          <Button variant="soft" onClick={() => setPage((value) => value + 1)}>{m.loadMore}</Button>
        ) : null}
      </section>
    </>
  );
}
