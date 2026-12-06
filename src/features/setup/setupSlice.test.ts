import { describe, expect, it } from 'vite-plus/test';

import {
  finalPhaseChanged,
  playerBotToggled,
  playerCountChanged,
  playerNameChanged,
  setupReducer,
  setupReset,
} from './setupSlice';

const initial = setupReducer(undefined, { type: '@@init' });

describe('setupSlice', () => {
  it('starts with 4 players, 6 empty names, no bots and Phase 10 as the final phase', () => {
    expect(initial).toEqual({
      playerCount: 4,
      names: ['', '', '', '', '', ''],
      bots: [false, false, false, false, false, false],
      finalPhase: 10,
    });
  });

  it('finalPhaseChanged sets the final phase and ignores phases outside 3–10', () => {
    const shorter = setupReducer(initial, finalPhaseChanged(5));

    expect(shorter.finalPhase).toBe(5);
    expect(setupReducer(shorter, finalPhaseChanged(2)).finalPhase).toBe(5);
    expect(setupReducer(shorter, setupReset()).finalPhase).toBe(10);
  });

  it('playerBotToggled switches one seat between human and bot', () => {
    const once = setupReducer(initial, playerBotToggled(2));

    expect(once.bots).toEqual([false, false, true, false, false, false]);
    expect(setupReducer(once, playerBotToggled(2)).bots).toEqual(initial.bots);
    expect(setupReducer(initial, playerBotToggled(6))).toEqual(initial);
  });

  it('playerCountChanged sets the count and keeps typed names', () => {
    const named = setupReducer(initial, playerNameChanged({ seat: 4, name: 'Eve' }));
    const fewer = setupReducer(named, playerCountChanged(2));
    const more = setupReducer(fewer, playerCountChanged(6));

    expect(fewer.playerCount).toBe(2);
    expect(more.names[4]).toBe('Eve');
  });

  it('playerNameChanged sets the name for one seat', () => {
    const state = setupReducer(initial, playerNameChanged({ seat: 1, name: 'Maria' }));

    expect(state.names).toEqual(['', 'Maria', '', '', '', '']);
  });

  it('playerNameChanged ignores seats out of range', () => {
    expect(setupReducer(initial, playerNameChanged({ seat: 6, name: 'X' }))).toEqual(initial);
    expect(setupReducer(initial, playerNameChanged({ seat: -1, name: 'X' }))).toEqual(initial);
  });

  it('setupReset restores the initial state', () => {
    const changed = setupReducer(
      setupReducer(initial, playerCountChanged(6)),
      playerNameChanged({ seat: 0, name: 'Haris' })
    );

    expect(setupReducer(changed, setupReset())).toEqual(initial);
  });
});
