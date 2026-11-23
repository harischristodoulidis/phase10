import { describe, expect, it } from 'vite-plus/test';

import { botView, type Card, type GameState } from '@features/game-engine';

import { makeGame, num, setOf, wild, withPlayer } from '../test/makeGame';
import { localLabel, mistakeOf } from './jevReview';

// Phase 1 is two sets of three. With two pairs the hand is 2 cards short.
const pairs = () => [num(4), num(4, 'blue'), num(9), num(9, 'blue'), num(1), num(2)];

const drawView = (hand: Card[], top: Card) => botView(makeGame(hand, { discardPile: [top] }));

const playView = (game: GameState) => botView({ ...game, turnStep: 'play' });

describe('mistakeOf: draw', () => {
  it('flags taking a discard that doesn’t help the phase', () => {
    expect(mistakeOf(drawView(pairs(), num(7, 'green')), 'draw', 'discard')).toBe(
      "Took the green 7, which doesn't help the phase (still 2 cards short)"
    );
  });

  it('flags passing on a discard that brings the phase closer', () => {
    expect(mistakeOf(drawView(pairs(), num(4, 'green')), 'draw', 'deck')).toBe(
      'Passed on the green 4, which would have left the phase 1 card short instead of 2 cards short'
    );
  });

  it('accepts the deck when the discard is no use, and a useful discard', () => {
    expect(mistakeOf(drawView(pairs(), num(7, 'green')), 'draw', 'deck')).toBeNull();
    expect(mistakeOf(drawView(pairs(), num(4, 'green')), 'draw', 'discard')).toBeNull();
    expect(mistakeOf(drawView(pairs(), wild()), 'draw', 'discard')).toBeNull();
  });

  it('judges a player who is down by whether the card fits a group on the table', () => {
    const down = withPlayer(
      withPlayer(makeGame([num(2)], { discardPile: [num(7, 'blue')] }), 'Ana', {
        hasLaidDown: true,
      }),
      'Ben',
      { laidGroups: [setOf(7, 'g1')] }
    );
    const off = withPlayer(down, 'Ben', { laidGroups: [setOf(5, 'g1')] });

    expect(mistakeOf(botView(down), 'draw', 'deck')).toContain('fits a group on the table');
    expect(mistakeOf(botView(off), 'draw', 'discard')).toContain('fits no group on the table');
    expect(mistakeOf(botView(down), 'draw', 'discard')).toBeNull();
  });
});

describe('mistakeOf: discard', () => {
  const hand = [num(4), num(4, 'blue'), num(4, 'green'), num(9), num(9, 'blue'), num(2)];

  it('flags throwing away a card the phase needs', () => {
    const [four] = hand;
    expect(mistakeOf(playView(makeGame(hand)), 'discard', four?.id ?? '')).toBe(
      'Threw away the red 4, which the phase needs (now 2 cards short instead of 1 card short)'
    );
  });

  it('accepts a card the phase doesn’t need', () => {
    expect(mistakeOf(playView(makeGame(hand)), 'discard', hand[5]?.id ?? '')).toBeNull();
  });
});

describe('mistakeOf: Skip target', () => {
  const game = withPlayer(makeGame([num(4)]), 'Ben', { hasLaidDown: true });
  const [, ben, cy] = game.players;
  const cards = (n: number) => Array.from({ length: n }, () => num(6));

  it('flags skipping a player who isn’t down while another is', () => {
    expect(mistakeOf(playView(game), 'skipTarget', cy?.id ?? '')).toMatch(
      /^Skipped Cy: not down, \d+ cards, Phase 1 instead of Ben: down/
    );
  });

  it('flags skipping a player with 2 or more cards more than the leader', () => {
    const fewer = withPlayer(makeGame([num(4)]), 'Cy', { hand: cards(7) });
    expect(mistakeOf(playView(fewer), 'skipTarget', ben?.id ?? '')).toContain('instead of Cy');
  });

  it('accepts the leader, and a near tie on cards or phase', () => {
    const closeCards = withPlayer(makeGame([num(4)]), 'Cy', { hand: cards(9) });
    const higherPhase = withPlayer(makeGame([num(4)]), 'Cy', { phase: 3 });

    expect(mistakeOf(playView(game), 'skipTarget', ben?.id ?? '')).toBeNull();
    expect(mistakeOf(playView(closeCards), 'skipTarget', ben?.id ?? '')).toBeNull();
    expect(mistakeOf(playView(higherPhase), 'skipTarget', ben?.id ?? '')).toBeNull();
  });
});

describe('localLabel', () => {
  it('names the pile, card or opponent the local bot would pick', () => {
    const top = num(4, 'green');
    const two = num(2);
    const hand = [num(4), num(4, 'blue'), num(4, 'yellow'), num(9), num(9, 'blue'), two];

    expect(localLabel(drawView(pairs(), top), 'draw')).toBe('discard');
    expect(localLabel(playView(makeGame(hand)), 'discard')).toBe(two.id);
    expect(localLabel(playView(makeGame(hand)), 'draw')).toBeNull();
  });
});
