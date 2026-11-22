import { assertNever } from '@lib/assertNever';

import { botView, type BotOpponent, type BotView } from './botView';
import { draw, type DrawSource } from './draw';
import { canHit } from './hit';
import { planPhase } from './phasePlan';
import { getPhase } from './phases';
import { cardPoints } from './scoring';
import { discard, hit, layDown } from './turn';
import type { Card, GameState, PhaseRequirement, Result } from './types';

export type BotMove =
  | { kind: 'draw'; source: DrawSource }
  | { kind: 'layDown'; slots: string[][] }
  | { kind: 'hit'; cardIds: string[]; groupId: string }
  | { kind: 'discard'; cardId: string; skipTargetId?: string };

const without = (cards: readonly Card[], card: Card) => cards.filter((c) => c.id !== card.id);

// Fewest cards still needed after throwing away the least useful one.
function missingAfterDiscard(hand: readonly Card[], requirement: PhaseRequirement): number {
  return Math.min(...hand.map((card) => planPhase(without(hand, card), requirement).missing));
}

function chooseDraw(view: BotView): BotMove {
  const top = view.topDiscard;
  if (top === null || top.kind === 'skip') {
    return { kind: 'draw', source: 'deck' };
  }
  if (!view.canDrawDeck) {
    return { kind: 'draw', source: 'discard' };
  }
  const requirement = getPhase(view.phase);
  const isUseful = view.hasLaidDown
    ? view.table.some((group) => canHit(group, top))
    : top.kind === 'wild' ||
      missingAfterDiscard([...view.hand, top], requirement) <
        planPhase(view.hand, requirement).missing;
  return { kind: 'draw', source: isUseful ? 'discard' : 'deck' };
}

function findHit(view: BotView): BotMove | null {
  const playable = [
    ...view.hand.filter((card) => card.kind === 'number'),
    ...view.hand.filter((card) => card.kind === 'wild'),
  ];
  for (const card of playable) {
    const group = view.table.find((g) => canHit(g, card));
    if (group !== undefined) {
      return { kind: 'hit', cardIds: [card.id], groupId: group.id };
    }
  }
  return null;
}

// Closest to going out first: laid down, then fewest cards, then highest phase.
function skipTarget(opponents: readonly BotOpponent[]): string | undefined {
  const targets = opponents.filter((o) => o.canBeSkipped);
  const sorted = [...targets].sort(
    (a, b) =>
      Number(b.hasLaidDown) - Number(a.hasLaidDown) || a.handSize - b.handSize || b.phase - a.phase
  );
  return sorted[0]?.id;
}

// How many other cards in hand could share a group with this one in the current phase.
function connections(card: Card, hand: readonly Card[], requirement: PhaseRequirement): number {
  if (card.kind !== 'number') {
    return 0;
  }
  const others = hand.filter((c) => c.kind === 'number' && c.id !== card.id);
  return requirement.groups.reduce((total, group) => {
    const related = others.filter((other) => {
      if (other.kind !== 'number') {
        return false;
      }
      switch (group.type) {
        case 'set':
          return other.value === card.value;
        case 'run':
          return other.value !== card.value && Math.abs(other.value - card.value) < group.size;
        case 'color':
          return other.color === card.color;
        default:
          return assertNever(group.type);
      }
    });
    return total + related.length;
  }, 0);
}

function chooseDiscard(view: BotView): BotMove {
  const skip = view.hand.find((card) => card.kind === 'skip');
  if (skip !== undefined) {
    return { kind: 'discard', cardId: skip.id, skipTargetId: skipTarget(view.opponents) };
  }
  const nonWild = view.hand.filter((card) => card.kind !== 'wild');
  const pool = nonWild.length > 0 ? nonWild : view.hand;
  const requirement = getPhase(view.phase);
  const rank = (card: Card): [number, number, number] => [
    view.hasLaidDown ? 0 : planPhase(without(view.hand, card), requirement).missing,
    view.hasLaidDown ? 0 : connections(card, view.hand, requirement),
    -cardPoints(card),
  ];
  const ranked = pool
    .map((card) => ({ card, rank: rank(card) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2]);
  // An empty hand only happens once the round is over, where the engine refuses any move.
  return { kind: 'discard', cardId: ranked[0]?.card.id ?? '' };
}

function choosePlay(view: BotView): BotMove {
  if (!view.hasLaidDown) {
    const plan = planPhase(view.hand, getPhase(view.phase));
    if (plan.slots !== null) {
      return { kind: 'layDown', slots: plan.slots.map((slot) => slot.map((card) => card.id)) };
    }
    return chooseDiscard(view);
  }
  return findHit(view) ?? chooseDiscard(view);
}

/** The bot's next single move for its turn, decided only from what it can see. */
export function chooseBotMove(view: BotView): BotMove {
  return view.turnStep === 'draw' ? chooseDraw(view) : choosePlay(view);
}

// A move the engine always accepts on a bot's turn: any legal draw, or the first card in hand.
function lastResortMove(view: BotView): BotMove {
  if (view.turnStep === 'draw') {
    return { kind: 'draw', source: view.canDrawDeck ? 'deck' : 'discard' };
  }
  const target = view.opponents.find((o) => o.canBeSkipped)?.id;
  return { kind: 'discard', cardId: view.hand[0]?.id ?? '', skipTargetId: target };
}

/**
 * The move as given if the engine accepts it, otherwise the local bot's own choice,
 * and as a last resort any legal move, so a bot's turn can never stall.
 */
export function resolveBotMove(state: GameState, move: BotMove): BotMove {
  if (applyBotMove(state, move).ok) {
    return move;
  }
  const view = botView(state);
  const own = chooseBotMove(view);
  return applyBotMove(state, own).ok ? own : lastResortMove(view);
}

export function applyBotMove(state: GameState, move: BotMove): Result<GameState> {
  switch (move.kind) {
    case 'draw':
      return draw(state, move.source);
    case 'layDown':
      return layDown(state, move.slots);
    case 'hit':
      return hit(state, move.cardIds, move.groupId);
    case 'discard':
      return discard(state, move.cardId, move.skipTargetId);
    default:
      return assertNever(move);
  }
}
