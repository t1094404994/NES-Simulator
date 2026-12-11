import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  readLibraryPreferences,
  readPlayerPreferences,
  readRecentGames,
  rememberRecentGame,
  writeLibraryPreferences,
  writePlayerPreferences,
} from '../lib/uiPreferences.ts';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    value: (key) => values.get(key),
  };
}

test('player preferences persist valid display controls and reject stale values', () => {
  const storage = memoryStorage();
  writePlayerPreferences(storage, {
    speed: '4',
    audioEnabled: false,
    scale: '2',
    renderer: 'webgl',
    aspect: '4:3',
  });
  assert.deepEqual(readPlayerPreferences(storage), {
    speed: '4',
    audioEnabled: false,
    scale: '2',
    renderer: 'webgl',
    aspect: '4:3',
  });
  storage.setItem('nes_player_preferences', JSON.stringify({
    speed: '99',
    scale: '8',
    renderer: 'unknown',
    aspect: '1:1',
  }));
  assert.deepEqual(readPlayerPreferences(storage), {
    speed: '1',
    audioEnabled: true,
    scale: 'fit',
    renderer: 'auto',
    aspect: '16:9',
  });
});

test('library preferences persist sort and density', () => {
  const storage = memoryStorage();
  writeLibraryPreferences(storage, { sort: 'title', view: 'compact' });
  assert.deepEqual(readLibraryPreferences(storage), { sort: 'title', view: 'compact' });
});

test('recent games are unique, newest first, and capped', () => {
  const storage = memoryStorage({ nes_recent_games: '["a","b","c","d","e","f"]' });
  rememberRecentGame(storage, 'c');
  assert.deepEqual(readRecentGames(storage), ['c', 'a', 'b', 'd', 'e', 'f']);
  rememberRecentGame(storage, 'g');
  assert.deepEqual(readRecentGames(storage), ['g', 'c', 'a', 'b', 'd', 'e']);
});

test('storage and malformed JSON failures remain observable', () => {
  assert.throws(() => readPlayerPreferences({
    getItem: () => '{broken',
  }), SyntaxError);
  assert.throws(() => writeLibraryPreferences({
    setItem: () => { throw new Error('storage unavailable'); },
  }, { sort: 'recent', view: 'comfortable' }), /storage unavailable/);
});
