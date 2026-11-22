import { useEffect, useState } from 'react';

import { useAppDispatch } from '@app/hooks';
import {
  botView,
  chooseBotMove,
  currentPlayer,
  resolveBotMove,
  type BotBrain,
  type GameState,
} from '@features/game-engine';

import { BOT_STEP_DELAY_MS, localDecider, type BotDecider, type BotDecision } from '../botDecider';
import { describeBotMove } from '../botMoveText';
import { BOT_COPY } from '../constants';
import { botMoved } from '../gameSlice';
import { isJevAvailable } from '../jev/constants';
import { jevDecider } from '../jev/jevDecider';

export type Deciders = Record<BotBrain, BotDecider>;

// A game saved with Jev bots plays locally in a build that can't reach Jev.
const DECIDERS: Deciders = { local: localDecider, jev: isJevAvailable ? jevDecider : localDecider };

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  });
}

// Plays a bot's turn one move at a time, with a pause so people can follow along. The pause
// and the decision run side by side, so a quick Jev answer adds no wait.
// `deciders` must be a stable reference (a module constant), or each render restarts the turn.
export function useBotTurn(game: GameState, deciders: Deciders = DECIDERS): string | null {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<string | null>(null);
  const player = currentPlayer(game);
  const isBotTurn = game.view === 'turn' && player.isBot;

  useEffect(() => {
    if (!isBotTurn) {
      return;
    }
    const abort = new AbortController();
    const view = botView(game);
    const decide = deciders[player.brain];
    const decided = decide(view, abort.signal).catch((): BotDecision => ({
      move: chooseBotMove(view),
      isFallback: true,
    }));
    void Promise.all([decided, wait(BOT_STEP_DELAY_MS, abort.signal)]).then(([decision]) => {
      if (abort.signal.aborted) {
        return;
      }
      const move = resolveBotMove(game, decision.move);
      const isFallback = player.brain === 'jev' && (decision.isFallback || move !== decision.move);
      const text = describeBotMove(game, move);
      setStatus(isFallback ? BOT_COPY.localFallback(text) : text);
      dispatch(botMoved(move));
    });
    return () => abort.abort();
  }, [game, isBotTurn, player.brain, deciders, dispatch]);

  return status;
}
