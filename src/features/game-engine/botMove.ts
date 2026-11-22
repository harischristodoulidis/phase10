import { assertNever } from '@lib/assertNever';

import {
  discardOptions,
  drawOptions,
  missingAfterTaking,
  missingNow,
  skipOptions,
  type DiscardOption,
} from './botOptions';
import { botView, type BotView } from './botView';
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

function chooseDraw(view: BotView): BotMove {
  const options = drawOptions(view);
  const top = view.topDiscard;
  if (top === null || !options.includes('discard')) {
    return { kind: 'draw', source: 'deck' };
  }
  if (!options.includes('deck')) {
    return { kind: 'draw', source: 'discard' };
  }
  const isUseful = view.hasLaidDown
    ? view.table.some((group) => canHit(group, top))
    : top.kind === 'wild' || missingAfterTaking(view, top) < missingNow(view);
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
    return { kind: 'discard', cardId: skip.id, skipTargetId: skipOptions(view)[0]?.id };
  }
  const options = discardOptions(view);
  const nonWild = options.filter((option) => option.card.kind !== 'wild');
  const pool = nonWild.length > 0 ? nonWild : options;
  const requirement = getPhase(view.phase);
  const rank = ({ card, missingAfter }: DiscardOption): [number, number, number] => [
    missingAfter,
    view.hasLaidDown ? 0 : connections(card, view.hand, requirement),
    -cardPoints(card),
  ];
  const ranked = pool
    .map((option) => ({ card: option.card, rank: rank(option) }))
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
