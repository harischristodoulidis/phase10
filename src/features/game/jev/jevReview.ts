import {
  canHit,
  chooseBotMove,
  discardOptions,
  missingAfterTaking,
  missingNow,
  skipOptions,
  type BotOpponent,
  type BotView,
} from '@features/game-engine';

import { cardName } from '../cardView';

// Checks Jev's picks against the phase-progress rules the local bot plays by. A pick is a
// mistake only when it's clearly worse on those rules, not merely different from the local bot.

const short = (missing: number) =>
  missing === 0 ? 'complete' : `${missing} ${missing === 1 ? 'card' : 'cards'} short`;

function drawMistake(view: BotView, label: string): string | null {
  const top = view.topDiscard;
  if (top === null) {
    return null;
  }
  const name = cardName(top);
  if (view.hasLaidDown) {
    const fits = view.table.some((group) => canHit(group, top));
    if (label === 'discard' && !fits) {
      return `Took the ${name}, which fits no group on the table`;
    }
    return label === 'deck' && fits
      ? `Passed on the ${name}, which fits a group on the table`
      : null;
  }
  const now = missingNow(view);
  const after = missingAfterTaking(view, top);
  if (label === 'discard' && top.kind !== 'wild' && after >= now) {
    return `Took the ${name}, which doesn't help the phase (still ${short(now)})`;
  }
  return label === 'deck' && after < now
    ? `Passed on the ${name}, which would have left the phase ${short(after)} instead of ${short(now)}`
    : null;
}

function discardMistake(view: BotView, label: string): string | null {
  const options = discardOptions(view);
  const chosen = options.find((option) => option.card.id === label);
  if (chosen === undefined || chosen.card.kind === 'skip') {
    return null;
  }
  const name = cardName(chosen.card);
  const best = Math.min(...options.map((option) => option.missingAfter));
  return chosen.missingAfter > best
    ? `Threw away the ${name}, which the phase needs (now ${short(chosen.missingAfter)} instead of ${short(best)})`
    : null;
}

// Clearly further from going out: not down while the leader is, or 2+ more cards at the same stage.
function isClearlyBehind(chosen: BotOpponent, leader: BotOpponent): boolean {
  if (chosen.hasLaidDown !== leader.hasLaidDown) {
    return leader.hasLaidDown;
  }
  return chosen.handSize - leader.handSize >= 2;
}

const describe = (o: BotOpponent) =>
  `${o.name}: ${o.hasLaidDown ? 'down' : 'not down'}, ${o.handSize} cards, Phase ${o.phase}`;

function skipMistake(view: BotView, label: string): string | null {
  const targets = skipOptions(view);
  const chosen = targets.find((o) => o.id === label);
  const top = targets[0];
  if (chosen === undefined || top === undefined || !isClearlyBehind(chosen, top)) {
    return null;
  }
  return `Skipped ${describe(chosen)} instead of ${describe(top)}`;
}

/** Why Jev's pick for a question was a clear mistake, or null when it was a fair choice. */
export function mistakeOf(view: BotView, key: string, label: string): string | null {
  switch (key) {
    case 'draw':
      return drawMistake(view, label);
    case 'discard':
      return discardMistake(view, label);
    case 'skipTarget':
      return skipMistake(view, label);
    default:
      return null;
  }
}

/** The label the local bot would pick for a question, or null if it wouldn't face it. */
export function localLabel(view: BotView, key: string): string | null {
  const move = chooseBotMove(view);
  if (key === 'draw') {
    return move.kind === 'draw' ? move.source : null;
  }
  if (move.kind !== 'discard') {
    return null;
  }
  return key === 'discard' ? move.cardId : (move.skipTargetId ?? null);
}
