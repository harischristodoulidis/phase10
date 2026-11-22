import { assertNever } from '@lib/assertNever';

import { CARD_COLORS, CARD_VALUES, MAX_CARD_VALUE } from './constants';
import type { Card, GroupRequirement, NumberCard, PhaseRequirement, WildCard } from './types';
import { validateSlots } from './validatePhase';

/** How close some cards are to a phase; `slots` is set only when the phase is complete. */
export type PhasePlan = { missing: number; slots: Card[][] | null };

type GroupPick = { group: number; cards: NumberCard[] };

type Draft = { picks: GroupPick[]; need: number; empty: number };

// Ways to start one group from the number cards still free (an empty pick is always allowed).
function candidates(requirement: GroupRequirement, free: readonly NumberCard[]): NumberCard[][] {
  const choices: NumberCard[][] = [[]];
  switch (requirement.type) {
    case 'set':
      for (const value of CARD_VALUES) {
        const same = free.filter((card) => card.value === value);
        for (let take = 1; take <= Math.min(same.length, requirement.size); take++) {
          choices.push(same.slice(0, take));
        }
      }
      return choices;
    case 'color':
      for (const color of CARD_COLORS) {
        const same = free.filter((card) => card.color === color);
        choices.push(same.slice(0, requirement.size));
      }
      return choices;
    case 'run':
      for (let start = 1; start + requirement.size - 1 <= MAX_CARD_VALUE; start++) {
        const run = Array.from({ length: requirement.size }, (_, i) =>
          free.find((card) => card.value === start + i)
        ).filter((card): card is NumberCard => card !== undefined);
        choices.push(run);
      }
      return choices;
    default:
      return assertNever(requirement.type);
  }
}

function missingOf(partial: Draft, wilds: number): number {
  return Math.max(partial.need - wilds, partial.empty);
}

function isBetter(a: Draft, b: Draft | null, wilds: number): boolean {
  if (b === null) {
    return true;
  }
  const diff = missingOf(a, wilds) - missingOf(b, wilds);
  return diff < 0 || (diff === 0 && a.need < b.need);
}

function search(
  order: readonly number[],
  groups: readonly GroupRequirement[],
  free: readonly NumberCard[],
  wilds: number
): Draft {
  const [index, ...rest] = order;
  if (index === undefined) {
    return { picks: [], need: 0, empty: 0 };
  }
  const requirement = groups[index];
  let best: Draft | null = null;
  for (const cards of candidates(requirement, free)) {
    const left = free.filter((card) => !cards.includes(card));
    const tail = search(rest, groups, left, wilds);
    const option: Draft = {
      picks: [{ group: index, cards }, ...tail.picks],
      need: tail.need + requirement.size - cards.length,
      empty: tail.empty + (cards.length === 0 ? 1 : 0),
    };
    if (isBetter(option, best, wilds)) {
      best = option;
    }
  }
  return best ?? { picks: [], need: 0, empty: 0 };
}

function orders(count: number): number[][] {
  return count === 2
    ? [
        [0, 1],
        [1, 0],
      ]
    : [Array.from({ length: count }, (_, i) => i)];
}

function toSlots(partial: Draft, groups: readonly GroupRequirement[], wilds: readonly WildCard[]) {
  let used = 0;
  return groups.map((requirement, i) => {
    const numbers = partial.picks.find((pick) => pick.group === i)?.cards ?? [];
    const fill = requirement.size - numbers.length;
    const slot: Card[] = [...numbers, ...wilds.slice(used, used + fill)];
    used += fill;
    return slot;
  });
}

export function planPhase(cards: readonly Card[], requirement: PhaseRequirement): PhasePlan {
  const numbers = cards.filter((card): card is NumberCard => card.kind === 'number');
  const wilds = cards.filter((card): card is WildCard => card.kind === 'wild');
  let best: Draft | null = null;
  for (const order of orders(requirement.groups.length)) {
    const option = search(order, requirement.groups, numbers, wilds.length);
    if (isBetter(option, best, wilds.length)) {
      best = option;
    }
  }
  if (best === null) {
    return { missing: Number.POSITIVE_INFINITY, slots: null };
  }
  const missing = missingOf(best, wilds.length);
  if (missing > 0) {
    return { missing, slots: null };
  }
  const slots = toSlots(best, requirement.groups, wilds);
  return validateSlots(slots, requirement).ok ? { missing, slots } : { missing: 1, slots: null };
}
