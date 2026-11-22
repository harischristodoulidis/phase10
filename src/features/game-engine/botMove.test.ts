import { describe, expect, it } from 'vite-plus/test';

import { applyBotMove, chooseBotMove, resolveBotMove, type BotMove } from './botMove';
import { botView } from './botView';
import { group, makePlayer, makeState, num, nums, skip, unwrap, wild } from './testUtils';
import type { Card, GameState, Player } from './types';

function botTurn(hand: Card[], overrides: Partial<GameState> = {}, me: Partial<Player> = {}) {
  return makeState({
    turnStep: 'play',
    drawPile: nums(1, 2, 3),
    discardPile: [num(12, 'green')],
    ...overrides,
    players: [
      makePlayer('Bot', { isBot: true, hand, ...me }),
      ...(overrides.players ?? [makePlayer('Maria', { hand: nums(1, 2) }), makePlayer('Sam')]),
    ],
  });
}

const move = (state: GameState) => chooseBotMove(botView(state));

describe('botView', () => {
  it('shows only what a player at the table could see', () => {
    const state = botTurn([num(4)]);
    const view = botView(state);
    const json = JSON.stringify(view);
    const hidden = [...state.drawPile, ...state.players.slice(1).flatMap((p) => p.hand)];

    expect(view.hand).toHaveLength(1);
    expect(view.opponents.map((o) => [o.name, o.handSize])).toEqual([
      ['Maria', 2],
      ['Sam', 0],
    ]);
    expect(hidden.filter((card) => json.includes(`"${card.id}"`))).toEqual([]);
    for (const opponent of view.opponents) {
      expect(Object.keys(opponent).sort()).toEqual(
        ['canBeSkipped', 'handSize', 'hasLaidDown', 'id', 'name', 'phase'].sort()
      );
    }
  });
});

describe('chooseBotMove: drawing', () => {
  it('takes a Wild from the discard pile', () => {
    const state = botTurn(nums(1, 3, 5), { turnStep: 'draw', discardPile: [wild()] });

    expect(move(state)).toEqual({ kind: 'draw', source: 'discard' });
  });

  it('takes a discard that brings it closer to its phase, and leaves one that does not', () => {
    const hand = nums(4, 4, 9, 9, 1, 2, 6, 7, 11, 12);
    const helps = botTurn(hand, { turnStep: 'draw', discardPile: [num(4, 'blue')] });
    const useless = botTurn(hand, { turnStep: 'draw', discardPile: [num(10, 'blue')] });

    expect(move(helps)).toEqual({ kind: 'draw', source: 'discard' });
    expect(move(useless)).toEqual({ kind: 'draw', source: 'deck' });
  });

  it('takes the discard when the draw pile is empty and can’t be refilled', () => {
    const state = botTurn(nums(1, 5), {
      turnStep: 'draw',
      drawPile: [],
      discardPile: [num(9, 'blue')],
    });

    expect(move(state)).toEqual({ kind: 'draw', source: 'discard' });
  });

  it('never tries to pick up a Skip', () => {
    expect(move(botTurn(nums(1), { turnStep: 'draw', discardPile: [skip()] }))).toEqual({
      kind: 'draw',
      source: 'deck',
    });
  });

  it('once down, takes a discard only if it fits a group on the table', () => {
    const me = { hasLaidDown: true, laidGroups: [group('set', nums(8, 8, 8), 'Bot-g1')] };
    const fits = botTurn(nums(1), { turnStep: 'draw', discardPile: [num(8, 'blue')] }, me);
    const misses = botTurn(nums(1), { turnStep: 'draw', discardPile: [num(3, 'blue')] }, me);

    expect(move(fits)).toEqual({ kind: 'draw', source: 'discard' });
    expect(move(misses)).toEqual({ kind: 'draw', source: 'deck' });
  });
});

describe('chooseBotMove: playing', () => {
  it('lays down its phase as soon as it holds it', () => {
    const state = botTurn([...nums(4, 4, 4, 9, 9), wild(), num(1)]);
    const next = unwrap(applyBotMove(state, move(state)));

    expect(next.players[0].hasLaidDown).toBe(true);
    expect(next.players[0].hand.map((c) => c.kind === 'number' && c.value)).toEqual([1]);
  });

  it('hits number cards before Wilds, onto any player’s group', () => {
    const maria = makePlayer('Maria', {
      hasLaidDown: true,
      laidGroups: [group('set', nums(6, 6, 6), 'Maria-g1')],
    });
    const w = wild();
    const six = num(6, 'blue');
    const state = botTurn([w, six, num(2)], { players: [maria] }, { hasLaidDown: true });

    expect(move(state)).toEqual({ kind: 'hit', cardIds: [six.id], groupId: 'Maria-g1' });
  });

  it('plays a Skip against the opponent closest to going out', () => {
    const s = skip();
    const players = [
      makePlayer('Maria', { hand: nums(1, 2, 3) }),
      makePlayer('Sam', { hand: nums(1, 2, 3, 4), hasLaidDown: true }),
    ];
    const state = botTurn([s, ...nums(1, 5)], { players });

    expect(move(state)).toEqual({ kind: 'discard', cardId: s.id, skipTargetId: 'Sam' });
  });

  it('breaks Skip target ties by fewest cards, then highest phase', () => {
    const s = skip();
    const fewer = [
      makePlayer('Maria', { hand: nums(1, 2, 3, 4, 5) }),
      makePlayer('Sam', { hand: nums(1, 2, 3) }),
    ];
    const higher = [
      makePlayer('Maria', { hand: nums(1, 2, 3), phase: 4 }),
      makePlayer('Sam', { hand: nums(1, 2, 3), phase: 7 }),
    ];

    expect(move(botTurn([s, num(1)], { players: fewer }))).toMatchObject({ skipTargetId: 'Sam' });
    expect(move(botTurn([s, num(1)], { players: higher }))).toMatchObject({ skipTargetId: 'Sam' });
  });

  it('plays a Skip with no target once everyone has been skipped', () => {
    const s = skip();
    const players = [makePlayer('Maria', { wasSkippedThisRound: true })];

    expect(move(botTurn([s, num(1)], { players }))).toEqual({
      kind: 'discard',
      cardId: s.id,
      skipTargetId: undefined,
    });
  });

  it('discards the least useful card and keeps its Wilds', () => {
    const lone = num(11, 'blue');
    const state = botTurn([...nums(4, 4, 9, 9), wild(), lone]);

    expect(move(state)).toEqual({ kind: 'discard', cardId: lone.id });
  });

  it('on a tie, discards the least connected card, then the highest-scoring one', () => {
    const loner = num(12, 'blue');
    const connected = [...nums(4, 4, 9, 9), num(2, 'green'), num(2, 'yellow'), loner];
    const three = num(3, 'blue');
    const eleven = num(11, 'green');

    expect(move(botTurn(connected))).toEqual({ kind: 'discard', cardId: loner.id });
    expect(move(botTurn([...nums(4, 4, 9, 9), three, eleven]))).toEqual({
      kind: 'discard',
      cardId: eleven.id,
    });
  });

  it('once down, discards its highest-scoring card', () => {
    const twelve = num(12, 'blue');

    expect(move(botTurn([num(2, 'green'), twelve], {}, { hasLaidDown: true }))).toEqual({
      kind: 'discard',
      cardId: twelve.id,
    });
  });

  it('keeps a legal move and replaces a refused one with its own choice', () => {
    const state = botTurn(nums(1, 5));
    const legal = { kind: 'discard', cardId: state.players[0].hand[0].id } as const;

    expect(resolveBotMove(state, legal)).toBe(legal);
    expect(resolveBotMove(state, { kind: 'draw', source: 'deck' })).toEqual(move(state));
  });

  it('falls back to any legal move when even its own choice is refused', () => {
    const s = skip();
    const state = botTurn([s, num(1)]);
    const refused: BotMove = { kind: 'hit', cardIds: ['missing'], groupId: 'none' };
    const resolved = resolveBotMove(state, refused);

    expect(applyBotMove(state, resolved).ok).toBe(true);
    expect(resolveBotMove({ ...state, turnStep: 'draw' }, refused)).toMatchObject({
      kind: 'draw',
    });
  });

  it('lays down and hits in the same turn, going out on the last hit', () => {
    const hand = [...nums(4, 4, 4, 9, 9, 9), num(4, 'blue')];
    let state = botTurn(hand);
    const kinds: string[] = [];
    while (state.view === 'turn' && kinds.length < 10) {
      const next = move(state);
      kinds.push(next.kind);
      state = unwrap(applyBotMove(state, next));
    }

    expect(kinds).toEqual(['layDown', 'hit']);
    expect(state.view).toBe('roundSummary');
    expect(state.players[0].hand).toEqual([]);
  });

  it('discards a Wild only when it holds nothing else', () => {
    const w = wild();
    expect(move(botTurn([w], {}, { hasLaidDown: true }))).toEqual({
      kind: 'discard',
      cardId: w.id,
    });
  });
});
