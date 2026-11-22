import { describe, expect, it } from 'vite-plus/test';

import {
  discardOptions,
  drawOptions,
  missingAfterTaking,
  missingNow,
  skipOptions,
} from './botOptions';
import { botView } from './botView';
import { makePlayer, makeState, num, nums, skip, wild } from './testUtils';
import type { Card, GameState, Player } from './types';

function view(hand: Card[], overrides: Partial<GameState> = {}, others: Player[] = []) {
  return botView(
    makeState({
      turnStep: 'draw',
      drawPile: nums(1, 2),
      discardPile: [num(7, 'blue')],
      ...overrides,
      players: [makePlayer('Bot', { isBot: true, hand }), ...others],
    })
  );
}

describe('drawOptions', () => {
  it('offers both piles when the top discard can be taken', () => {
    expect(drawOptions(view(nums(1)))).toEqual(['deck', 'discard']);
  });

  it('never offers a Skip, and keeps the draw pile even when it is empty', () => {
    expect(drawOptions(view(nums(1), { discardPile: [skip()] }))).toEqual(['deck']);
    expect(drawOptions(view(nums(1), { discardPile: [skip()], drawPile: [] }))).toEqual(['deck']);
  });

  it('offers only the discard when the draw pile is empty and can’t be refilled', () => {
    expect(drawOptions(view(nums(1), { drawPile: [] }))).toEqual(['discard']);
  });
});

describe('missing cards', () => {
  it('counts the cards still needed now and after taking a card', () => {
    const v = view(nums(4, 4, 9, 9, 1, 2, 6, 7, 11, 12));

    expect(missingNow(v)).toBe(2);
    expect(missingAfterTaking(v, num(4, 'blue'))).toBe(1);
    expect(missingAfterTaking(v, wild())).toBe(1);
    expect(missingAfterTaking(v, num(10, 'blue'))).toBe(2);
  });
});

describe('discardOptions', () => {
  it('lists every card with the cards still needed once it is gone', () => {
    const keep = nums(4, 4, 4);
    const lone = num(12, 'blue');
    const hand = [...keep, ...nums(9, 9), lone];
    const options = discardOptions(view(hand));

    expect(options.map((o) => o.card.id)).toEqual(hand.map((c) => c.id));
    expect(options.find((o) => o.card.id === lone.id)?.missingAfter).toBe(1);
    expect(options.find((o) => o.card.id === keep[0].id)?.missingAfter).toBe(2);
  });
});

describe('skipOptions', () => {
  it('leaves out skipped players and puts the one closest to going out first', () => {
    const others = [
      makePlayer('Maria', { hand: nums(1, 2) }),
      makePlayer('Sam', { hand: nums(1, 2, 3), hasLaidDown: true }),
      makePlayer('Zoe', { hand: nums(1), wasSkippedThisRound: true }),
    ];

    expect(skipOptions(view(nums(1), {}, others)).map((o) => o.id)).toEqual(['Sam', 'Maria']);
  });
});
