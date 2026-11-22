import { currentPlayer, describeCard, type BotMove, type GameState } from '@features/game-engine';

import { assertNever } from '@lib/assertNever';

import { BOT_COPY } from './constants';
import { groupDetail, groupLabel } from './hitAction';

// Says what a bot is about to do, using only what the table can see.
export function describeBotMove(game: GameState, move: BotMove): string {
  const bot = currentPlayer(game);
  switch (move.kind) {
    case 'draw': {
      const top = game.discardPile.at(-1);
      return move.source === 'discard' && top !== undefined
        ? BOT_COPY.tookDiscard(bot.name, describeCard(top))
        : BOT_COPY.drewDeck(bot.name);
    }
    case 'layDown':
      return BOT_COPY.laidDown(bot.name, bot.phase);
    case 'hit': {
      const owner = game.players.find((p) => p.laidGroups.some((g) => g.id === move.groupId));
      const group = owner?.laidGroups.find((g) => g.id === move.groupId);
      const [card] = bot.hand.filter((c) => move.cardIds.includes(c.id));
      if (owner === undefined || group === undefined || card === undefined) {
        return BOT_COPY.thinking(bot.name);
      }
      const label = `${groupLabel(group).toLowerCase()} (${groupDetail(group)})`;
      return BOT_COPY.hit(
        bot.name,
        describeCard(card),
        label,
        owner.id === bot.id ? null : owner.name
      );
    }
    case 'discard': {
      const card = bot.hand.find((c) => c.id === move.cardId);
      const target = game.players.find((p) => p.id === move.skipTargetId);
      if (card?.kind === 'skip' && target !== undefined) {
        return BOT_COPY.skipped(bot.name, target.name);
      }
      return card === undefined
        ? BOT_COPY.thinking(bot.name)
        : BOT_COPY.discarded(bot.name, describeCard(card));
    }
    default:
      return assertNever(move);
  }
}
