import { chooseBotMove } from '@features/game-engine';

import type { BotDecider, BotDecision } from '../botDecider';
import { JEV_ENDPOINT, JEV_TIMEOUT_MS } from './constants';
import { isBotMove } from './isBotMove';
import { jevRequest } from './jevQuestions';

type Send = (url: string, init: RequestInit) => Promise<Response>;

function moveOf(reply: unknown): unknown {
  return typeof reply === 'object' && reply !== null && 'move' in reply ? reply.move : null;
}

/**
 * Asks Jev, through the dev server, for the bot's draw, discard and Skip target. Laying down
 * and hitting stay local, and any failure, timeout or unsure answer falls back to the local bot.
 */
export function makeJevDecider(send: Send): BotDecider {
  return async (view, signal): Promise<BotDecision> => {
    const move = chooseBotMove(view);
    const isStrategic = move.kind === 'draw' || move.kind === 'discard';
    if (!isStrategic || jevRequest(view) === null) {
      return { move, isFallback: false };
    }
    const fallback: BotDecision = { move, isFallback: true };
    try {
      const response = await send(JEV_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ view }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(JEV_TIMEOUT_MS)]),
      });
      const answer = moveOf(response.ok ? await response.json() : null);
      // Jev only picks draws and discards, so a reply of another kind is never played.
      return isBotMove(answer) && answer.kind === move.kind
        ? { move: answer, isFallback: false }
        : fallback;
    } catch {
      return fallback;
    }
  };
}

export const jevDecider: BotDecider = makeJevDecider((url, init) => fetch(url, init));
