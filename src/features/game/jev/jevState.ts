import { getPhase, missingNow, type BotView, type TableGroup } from '@features/game-engine';

import { cardName } from '../cardView';
import { groupDetail, groupLabel } from '../hitAction';

const RULES =
  'You are a computer player in the card game Phase 10. Each round you try to lay down your ' +
  'phase (sets: same number, runs: numbers in a row, color: same color; a Wild fits anywhere, ' +
  'a Skip fits nowhere), then get rid of every card. The first player to empty their hand ' +
  'ends the round, and cards left in hand score points against you.';

function progress(view: BotView): string {
  if (view.hasLaidDown) {
    return 'You have laid down your phase. Add cards to groups on the table and go out fast.';
  }
  const missing = missingNow(view);
  return missing === 0
    ? 'Your hand already completes your phase.'
    : `You are ${missing === 1 ? '1 card' : `${missing} cards`} away from completing it.`;
}

function groupText(view: BotView, group: TableGroup): string {
  const owner =
    group.ownerId === view.playerId
      ? 'Your'
      : `${view.opponents.find((o) => o.id === group.ownerId)?.name ?? 'Someone'}’s`;
  return `${owner} ${groupLabel(group).toLowerCase()} (${groupDetail(group)})`;
}

/** What Jev reads about the table: only what this bot could see, in plain words. */
export function jevState(view: BotView): string {
  const { label } = getPhase(view.phase);
  const top = view.topDiscard === null ? 'empty' : cardName(view.topDiscard);
  const table = view.table.map((group) => groupText(view, group));
  const opponents = view.opponents.map(
    (o) =>
      `${o.name}: Phase ${o.phase}, ${o.handSize} cards, ${o.hasLaidDown ? 'laid down' : 'not down yet'}`
  );
  return [
    RULES,
    `Your phase: Phase ${view.phase}, ${label}. ${progress(view)}`,
    `Your hand: ${view.hand.map(cardName).join(', ')}.`,
    `Top of the discard pile: ${top}.`,
    `Groups on the table: ${table.length === 0 ? 'none' : table.join('; ')}.`,
    `Opponents: ${opponents.join('; ')}.`,
  ].join('\n');
}
