import { afterEach, describe, expect, it } from 'vite-plus/test';

import { gameStarted } from '@features/game';
import { playerCountChanged } from '@features/setup';

import { loadPersistedState, makeStore, STORAGE_KEY } from './store';

const names = ['A', 'B', 'C', '', '', ''];
const validSetup = {
  playerCount: 3,
  names,
  bots: [false, true, false, false, false, false],
  finalPhase: 7,
};
const seats = [
  { name: 'A', isBot: false },
  { name: 'B', isBot: true },
];

afterEach(() => localStorage.clear());

describe('store persistence', () => {
  it('loads a valid saved setup', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ setup: validSetup }));

    expect(loadPersistedState()).toEqual({ setup: validSetup });
  });

  it('loads a setup saved before computer players existed', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ setup: { playerCount: 3, names } }));

    expect(loadPersistedState()).toEqual({
      setup: { playerCount: 3, names, bots: names.map(() => false), finalPhase: 10 },
    });
  });

  it('discards an invalid saved setup', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ setup: { playerCount: 9, names: [] } }));

    expect(loadPersistedState()).toEqual({});
  });

  it('discards saved data that is not an object', () => {
    localStorage.setItem(STORAGE_KEY, '42');

    expect(loadPersistedState()).toEqual({});
  });

  it('saves setup and game to localStorage after an action', () => {
    const store = makeStore();
    store.dispatch(playerCountChanged(5));

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      setup: store.getState().setup,
      game: null,
    });
  });

  it('loads a saved game and drops an invalid one', () => {
    const store = makeStore();
    store.dispatch(gameStarted(seats));
    const { game } = store.getState();

    expect(loadPersistedState()).toEqual({ setup: store.getState().setup, game });

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ game: { players: [] } }));
    expect(loadPersistedState()).toEqual({});
  });

  it('loads a game saved before the tiebreak flag and finisher list existed', () => {
    const store = makeStore();
    store.dispatch(gameStarted(seats));
    const { game } = store.getState();
    if (game === null) {
      throw new Error('No game started.');
    }
    const { isTiebreak: _, finisherIds: __, ...oldGame } = game;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ game: oldGame }));

    expect(loadPersistedState().game).toEqual({ ...oldGame, isTiebreak: false, finisherIds: [] });
  });

  it('loads a game saved before computer players existed', () => {
    const store = makeStore();
    store.dispatch(gameStarted(seats));
    const { game } = store.getState();
    if (game === null) {
      throw new Error('No game started.');
    }
    const oldPlayers = game.players.map((player) =>
      Object.fromEntries(Object.entries(player).filter(([key]) => key !== 'isBot'))
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ game: { ...game, players: oldPlayers } }));

    expect(loadPersistedState().game?.players.map((p) => p.isBot)).toEqual([false, false]);
  });

  it('loads a game saved before the final phase could be chosen as a game to Phase 10', () => {
    const store = makeStore();
    store.dispatch(gameStarted(seats, 4));
    const { game } = store.getState();
    if (game === null) {
      throw new Error('No game started.');
    }
    const { finalPhase, ...oldGame } = game;
    expect(finalPhase).toBe(4);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ game: oldGame }));

    expect(loadPersistedState().game?.finalPhase).toBe(10);
  });
});
