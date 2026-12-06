import { describe, expect, it } from 'vite-plus/test';

import type { RootState } from '@app/store';

import {
  selectActiveNames,
  selectActiveSeats,
  selectCanStart,
  selectPlayerCount,
} from './selectors';

const NO_BOTS = [false, false, false, false, false, false];

function stateWith(
  playerCount: RootState['setup']['playerCount'],
  names: string[],
  bots: boolean[] = NO_BOTS
): RootState {
  return { setup: { playerCount, names, bots, finalPhase: 10 }, game: null };
}

describe('setup selectors', () => {
  it('selectPlayerCount returns the count', () => {
    expect(selectPlayerCount(stateWith(3, ['', '', '', '', '', '']))).toBe(3);
  });

  it('selectActiveNames returns only the seats in play', () => {
    const state = stateWith(3, ['A', 'B', 'C', 'D', 'E', 'F']);

    expect(selectActiveNames(state)).toEqual(['A', 'B', 'C']);
  });

  it('selectCanStart is false when an active name is blank or whitespace', () => {
    expect(selectCanStart(stateWith(2, ['A', '', '', '', '', '']))).toBe(false);
    expect(selectCanStart(stateWith(2, ['A', '   ', '', '', '', '']))).toBe(false);
  });

  it('selectCanStart ignores seats outside the player count', () => {
    expect(selectCanStart(stateWith(2, ['A', 'B', '', '', '', '']))).toBe(true);
  });

  // Tests run without the dev server's key, so bots play locally here.
  it('names blank bot seats and keeps a bot’s own name', () => {
    const bots = [false, true, true, false, false, false];
    const state = stateWith(3, ['A', ' ', 'Robo', '', '', ''], bots);

    expect(selectActiveSeats(state)).toEqual([
      { name: 'A', isBot: false, brain: 'local' },
      { name: 'Bot 2', isBot: true, brain: 'local' },
      { name: 'Robo', isBot: true, brain: 'local' },
    ]);
    expect(selectCanStart(state)).toBe(true);
  });

  it('gives a blank bot seat another name when its default is already taken', () => {
    const bots = [false, true, false, false, false, false];
    const state = stateWith(2, ['Bot 2', '', '', '', '', ''], bots);

    expect(selectActiveSeats(state).map((seat) => seat.name)).toEqual(['Bot 2', 'Computer 2']);
  });

  it('selectCanStart needs at least one human', () => {
    const allBots = [true, true, false, false, false, false];

    expect(selectCanStart(stateWith(2, ['', '', '', '', '', ''], allBots))).toBe(false);
  });
});
