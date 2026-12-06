import { describe, expect, it, vi } from 'vite-plus/test';

import { selectActiveSeats } from './selectors';

vi.mock('@features/game', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  isJevAvailable: true,
}));

describe('setup selectors with Jev available', () => {
  it('has every bot ask Jev and keeps humans local', () => {
    const setup = {
      playerCount: 3 as const,
      names: ['Ana', '', '', '', '', ''],
      bots: [false, true, true, false, false, false],
      finalPhase: 10 as const,
    };

    expect(selectActiveSeats({ setup, game: null }).map((seat) => seat.brain)).toEqual([
      'local',
      'jev',
      'jev',
    ]);
  });
});
