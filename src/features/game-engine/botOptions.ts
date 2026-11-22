import type { BotOpponent, BotView } from './botView';
import type { DrawSource } from './draw';
import { planPhase } from './phasePlan';
import { getPhase } from './phases';
import type { Card } from './types';

export type DiscardOption = { card: Card; missingAfter: number };

const without = (cards: readonly Card[], card: Card) => cards.filter((c) => c.id !== card.id);

/** Cards the bot still needs for its phase (0 once it's down). */
export function missingNow(view: BotView): number {
  return view.hasLaidDown ? 0 : planPhase(view.hand, getPhase(view.phase)).missing;
}

/** Cards still needed after taking this card and then discarding the least useful one. */
export function missingAfterTaking(view: BotView, card: Card): number {
  if (view.hasLaidDown) {
    return 0;
  }
  const hand = [...view.hand, card];
  const requirement = getPhase(view.phase);
  return Math.min(...hand.map((c) => planPhase(without(hand, c), requirement).missing));
}

/** The piles the bot may draw from. An empty draw pile still counts when nothing else can be drawn. */
export function drawOptions(view: BotView): DrawSource[] {
  const top = view.topDiscard;
  const canTake = top !== null && top.kind !== 'skip';
  const sources: DrawSource[] = [];
  if (view.canDrawDeck || !canTake) {
    sources.push('deck');
  }
  if (canTake) {
    sources.push('discard');
  }
  return sources;
}

/** Every card in hand, with the cards still needed for the phase once it's gone. */
export function discardOptions(view: BotView): DiscardOption[] {
  const requirement = getPhase(view.phase);
  return view.hand.map((card) => ({
    card,
    missingAfter: view.hasLaidDown ? 0 : planPhase(without(view.hand, card), requirement).missing,
  }));
}

/** Opponents a Skip can still hit, closest to going out first: down, fewest cards, highest phase. */
export function skipOptions(view: BotView): BotOpponent[] {
  return view.opponents
    .filter((o) => o.canBeSkipped)
    .sort(
      (a, b) =>
        Number(b.hasLaidDown) - Number(a.hasLaidDown) ||
        a.handSize - b.handSize ||
        b.phase - a.phase
    );
}
