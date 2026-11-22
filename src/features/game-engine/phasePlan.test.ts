import { describe, expect, it } from 'vite-plus/test';

import { planPhase } from './phasePlan';
import { getPhase } from './phases';
import { num, nums, skip, wild } from './testUtils';
import type { PhaseNumber } from './types';
import { validateSlots } from './validatePhase';

const plan = (phase: PhaseNumber, cards: Parameters<typeof planPhase>[0]) =>
  planPhase(cards, getPhase(phase));

describe('planPhase', () => {
  it('finds a complete phase and splits it into valid slots', () => {
    const result = plan(1, [...nums(4, 4, 4, 9, 9), wild(), num(1), skip()]);

    expect(result.missing).toBe(0);
    expect(result.slots?.map((slot) => slot.length)).toEqual([3, 3]);
    expect(result.slots && validateSlots(result.slots, getPhase(1)).ok).toBe(true);
  });

  it('counts the cards still missing', () => {
    expect(plan(1, nums(4, 4, 9, 1, 2)).missing).toBe(3);
    expect(plan(4, nums(1, 2, 3, 5, 6)).missing).toBe(2);
    expect(plan(8, [num(1, 'blue'), num(5, 'blue'), num(9, 'red')]).missing).toBe(5);
    expect(plan(1, []).missing).toBe(6);
  });

  it('needs a number card in every group, however many Wilds there are', () => {
    const result = plan(1, [num(5), wild(), wild(), wild(), wild(), wild()]);

    expect(result.missing).toBe(1);
    expect(result.slots).toBeNull();
  });

  it('shares the cards between a set and a run', () => {
    const result = plan(2, [...nums(7, 7, 7, 3, 4, 5), wild()]);

    expect(result.missing).toBe(0);
    expect(result.slots?.map((slot) => slot.length)).toEqual([3, 4]);
  });

  it('builds runs at the top edge', () => {
    expect(plan(4, [...nums(8, 9, 10, 11, 12), wild(), wild()]).missing).toBe(0);
    expect(plan(6, nums(4, 5, 6, 7, 8, 9, 10, 11, 12)).missing).toBe(0);
  });

  it('plans a color phase and both sets of Phase 10', () => {
    const blues = [num(1, 'blue'), num(3, 'blue'), num(5, 'blue'), num(7, 'blue')];
    expect(plan(8, [...blues, num(9, 'blue'), num(11, 'blue'), wild()]).missing).toBe(0);
    expect(plan(10, [...nums(2, 2, 2, 2, 8, 8), wild()]).missing).toBe(0);
  });
});
