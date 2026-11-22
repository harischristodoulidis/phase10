import { useEffect, useState } from 'react';

import { useAppDispatch } from '@app/hooks';
import {
  botView,
  chooseBotMove,
  currentPlayer,
  resolveBotMove,
  type GameState,
} from '@features/game-engine';

import { BOT_STEP_DELAY_MS, localDecider, type BotDecider } from '../botDecider';
import { describeBotMove } from '../botMoveText';
import { botMoved } from '../gameSlice';

// Plays a bot's turn one move at a time, with a pause so people can follow along.
// `decide` must be a stable reference (a module constant), or the timer restarts every render.
export function useBotTurn(game: GameState, decide: BotDecider = localDecider): string | null {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<string | null>(null);
  const isBotTurn = game.view === 'turn' && currentPlayer(game).isBot;

  useEffect(() => {
    if (!isBotTurn) {
      return;
    }
    let isCancelled = false;
    const timer = setTimeout(() => {
      const view = botView(game);
      const decided = decide(view).catch(() => chooseBotMove(view));
      void decided.then((answer) => {
        if (isCancelled) {
          return;
        }
        const move = resolveBotMove(game, answer);
        setStatus(describeBotMove(game, move));
        dispatch(botMoved(move));
      });
    }, BOT_STEP_DELAY_MS);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [game, isBotTurn, decide, dispatch]);

  return status;
}
