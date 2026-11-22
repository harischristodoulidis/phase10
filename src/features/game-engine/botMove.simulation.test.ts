import { describe, expect, it } from 'vite-plus/test';

import { applyBotMove, chooseBotMove } from './botMove';
import { botView } from './botView';
import { startGame, startNextRound } from './round';
import { bots, humans, unwrap } from './testUtils';
import type { GameState } from './types';

const MAX_MOVES = 20_000;

// Every seat is played by the bot; the one human seat only satisfies startGame.
function playOut(seed: number, count: number): { game: GameState; refused: string[] } {
  const started = unwrap(startGame([...humans('Haris'), ...bots(count - 1)], seed));
  let game: GameState = {
    ...started,
    players: started.players.map((p) => ({ ...p, isBot: true })),
  };
  const refused: string[] = [];
  for (let moves = 0; moves < MAX_MOVES && game.view !== 'gameOver'; moves++) {
    if (game.view === 'roundSummary') {
      game = unwrap(startNextRound(game));
      continue;
    }
    const result = applyBotMove(game, chooseBotMove(botView(game)));
    if (!result.ok) {
      refused.push(result.reason);
      break;
    }
    game = result.value;
  }
  return { game, refused };
}

describe('bots playing whole games', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('finishes seeded game %i legally', (seed) => {
    const { game, refused } = playOut(seed, 2 + (seed % 5));

    expect(refused).toEqual([]);
    expect(game.view).toBe('gameOver');
    expect(game.winnerId).not.toBeNull();
  });
});
