import { chooseBotMove, type BotMove, type BotView } from '@features/game-engine';

/** Picks a bot's next move. Async so a remote model (such as Jev) can stand in for the local bot. */
export type BotDecider = (view: BotView) => Promise<BotMove>;

export const localDecider: BotDecider = (view) => Promise.resolve(chooseBotMove(view));

export const BOT_STEP_DELAY_MS = 900;
