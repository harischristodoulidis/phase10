import type { GameState } from '@features/game-engine';

import { isJevAvailable, JEV_ROUNDS_ENDPOINT } from './constants';
import { hasRoundEnded, roundReport } from './roundLog';

type Send = (url: string, init: RequestInit) => Promise<Response>;

/**
 * When a round has just ended, posts how each player did to the dev server, which appends it to
 * logs/jev-rounds.jsonl. Only `vp dev` with a Jev key has that route; a lost report is dropped.
 */
export function logRoundEnd(
  game: GameState | null,
  before: GameState | null,
  send: Send = (url, init) => fetch(url, init),
  isEnabled: boolean = isJevAvailable
): void {
  if (!isEnabled || game === null || before === null || !hasRoundEnded(game, before)) {
    return;
  }
  void send(JEV_ROUNDS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(roundReport(game, before)),
  }).catch(() => undefined);
}
