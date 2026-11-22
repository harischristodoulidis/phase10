import { chooseBotMove, type BotMove, type BotView } from '@features/game-engine';

/** A bot's next move; `isFallback` when the local bot stepped in because Jev couldn't answer. */
export type BotDecision = { move: BotMove; isFallback: boolean };

/** Picks a bot's next move. Async so a remote model (such as Jev) can stand in for the local bot. */
export type BotDecider = (view: BotView, signal: AbortSignal) => Promise<BotDecision>;

export const localDecider: BotDecider = (view) =>
  Promise.resolve({ move: chooseBotMove(view), isFallback: false });

export const BOT_STEP_DELAY_MS = 900;
