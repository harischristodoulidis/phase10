import { describe, expect, it } from 'vite-plus/test';

import { DECK_SIZE, HAND_SIZE, SEAT_COLORS } from './constants';
import { startGame, startNextRound } from './round';
import { skipTargets } from './skip';
import {
  bots,
  group,
  humans,
  makePlayer,
  makeState,
  num,
  nums,
  skip,
  unwrap,
  wild,
} from './testUtils';
import { discard } from './turn';
import type { Card, GameState, Seat } from './types';

const NAMES = ['Haris', 'Maria', 'Sam', 'Ana', 'Leo', 'Kim'];

const seats = (count: number) => humans(...NAMES.slice(0, count));

function topIsSkip(state: GameState): boolean {
  return state.discardPile.at(-1)?.kind === 'skip';
}

function findGame(predicate: (state: GameState) => boolean): GameState {
  for (let seed = 1; seed < 5000; seed++) {
    const state = unwrap(startGame(seats(3), seed));
    if (predicate(state)) {
      return state;
    }
  }
  throw new Error('No seed found.');
}

// A game with two humans and a bot whose first turn goes to a bot or a human.
function findSeat(isBot: boolean): GameState {
  for (let seed = 1; seed < 500; seed++) {
    const state = unwrap(startGame([...humans('Haris', 'Maria'), ...bots(1)], seed));
    if (state.players[state.currentPlayerIndex].isBot === isBot) {
      return state;
    }
  }
  throw new Error('No seed found.');
}

function allCards(state: GameState): Card[] {
  return [...state.players.flatMap((p) => p.hand), ...state.drawPile, ...state.discardPile];
}

describe('startGame', () => {
  it.each([2, 3, 4, 5, 6])('deals a new game for %i players', (count) => {
    const state = unwrap(startGame(seats(count), 7));

    expect(state.players.map((p) => [p.id, p.name, p.color, p.phase, p.score])).toEqual(
      NAMES.slice(0, count).map((name, i) => [`p${i + 1}`, name, SEAT_COLORS[i], 1, 0])
    );
    for (const player of state.players) {
      expect(player.hand).toHaveLength(HAND_SIZE);
    }
    expect(allCards(state)).toHaveLength(DECK_SIZE);
    expect(state.dealerIndex).toBe(count - 1);
    expect(state.currentPlayerIndex).toBe(topIsSkip(state) ? 1 : 0);
    expect([state.round, state.view, state.turnStep, state.winnerId]).toEqual([
      1,
      'handoff',
      'draw',
      null,
    ]);
  });

  it('rejects fewer than 2 or more than 6 players', () => {
    expect(startGame(humans('Haris'), 1)).toEqual({ ok: false, reason: 'Choose 2 to 6 players.' });
    expect(startGame(humans(...NAMES, 'Zoe'), 1)).toEqual({
      ok: false,
      reason: 'Choose 2 to 6 players.',
    });
  });

  it('rejects a blank name and trims names', () => {
    expect(startGame(humans('Haris', '  '), 1)).toEqual({
      ok: false,
      reason: 'Every player needs a name.',
    });
    expect(unwrap(startGame(humans(' Haris ', 'Maria'), 1)).players[0].name).toBe('Haris');
  });

  it('deals the same game for the same seed', () => {
    expect(unwrap(startGame(seats(3), 9))).toEqual(unwrap(startGame(seats(3), 9)));
    expect(unwrap(startGame(seats(3), 9))).not.toEqual(unwrap(startGame(seats(3), 10)));
  });

  it('marks computer players and needs at least one human', () => {
    const mixed = [
      { name: 'Haris', isBot: false },
      { name: 'Bot 2', isBot: true },
    ];

    expect(unwrap(startGame(mixed, 1)).players.map((p) => p.isBot)).toEqual([false, true]);
    expect(startGame([{ ...mixed[1], name: 'Bot 1' }, mixed[1]], 1)).toEqual({
      ok: false,
      reason: 'At least one player must be human.',
    });
  });

  it('keeps a bot’s brain and gives humans the local one', () => {
    const seats: Seat[] = [
      { name: 'Haris', isBot: false, brain: 'jev' },
      { name: 'Bot 2', isBot: true, brain: 'jev' },
      { name: 'Bot 3', isBot: true },
    ];

    expect(unwrap(startGame(seats, 1)).players.map((p) => p.brain)).toEqual([
      'local',
      'jev',
      'local',
    ]);
  });

  it('skips the handoff for a bot and for the only human at the table', () => {
    const vsBots = (seed: number) =>
      unwrap(startGame([{ name: 'Haris', isBot: false }, ...bots(2)], seed));

    for (let seed = 1; seed <= 20; seed++) {
      expect(vsBots(seed).view).toBe('turn');
    }
  });

  it('keeps the handoff before a human turn when two humans play', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = unwrap(startGame([...humans('Haris', 'Maria'), ...bots(1)], seed));
      const first = game.players[game.currentPlayerIndex];
      expect(game.view).toBe(first.isBot ? 'turn' : 'handoff');
    }
    const humanFirst = findSeat(false);
    expect(humanFirst.view).toBe('handoff');
  });

  it('skips the first player when the first card is a Skip, using up their skip', () => {
    const state = findGame(topIsSkip);

    expect(state.currentPlayerIndex).toBe(1);
    expect(state.players[0].wasSkippedThisRound).toBe(true);
    expect(state.lastAction).toBe("The first card is a Skip · Haris's turn was skipped");
    expect(skipTargets(state).map((p) => p.name)).toEqual(['Sam']);
  });

  it('starts normally when the first card is a Wild', () => {
    const state = findGame((s) => s.discardPile.at(-1)?.kind === 'wild');

    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players.some((p) => p.wasSkippedThisRound)).toBe(false);
  });
});

describe('ending a round', () => {
  function goOut(players: GameState['players']): GameState {
    const state = makeState({ players });
    return unwrap(discard(state, players[0].hand[0].id));
  }

  it('scores the cards left in hand and advances players who laid down', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, score: 20 }),
      makePlayer('Maria', {
        hand: [...nums(1, 9, 10, 12), skip(), wild()],
        laidGroups: [group('set', nums(4, 4, 4))],
        hasLaidDown: true,
        phase: 3,
      }),
      makePlayer('Sam', { hand: [num(2)], phase: 2, score: 10 }),
    ]);

    expect(next.players.map((p) => [p.score, p.phase])).toEqual([
      [20, 2],
      [70, 4],
      [15, 2],
    ]);
    expect([next.view, next.turnStep, next.lastAction]).toEqual([
      'roundSummary',
      'done',
      'Haris went out',
    ]);
  });

  it('moves a player from Phase 9 to Phase 10 without ending the game', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 9 }),
      makePlayer('Maria'),
    ]);

    expect(next.players[0].phase).toBe(10);
    expect([next.view, next.winnerId]).toEqual(['roundSummary', null]);
  });

  it('ends the game when a Phase 10 player completes it, even if someone else goes out', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 5 }),
      makePlayer('Maria', { hand: [num(2)], hasLaidDown: true, phase: 10 }),
    ]);

    expect([next.view, next.winnerId]).toEqual(['gameOver', 'Maria']);
  });

  it('ends the game when one player completes Phase 10', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 80 }),
      makePlayer('Maria', { phase: 9, hasLaidDown: true }),
    ]);

    expect([next.view, next.winnerId, next.players[0].phase]).toEqual(['gameOver', 'Haris', 10]);
  });

  it('gives the win to the lower total when two players complete Phase 10', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 10, score: 40 }),
    ]);

    expect([next.view, next.winnerId]).toEqual(['gameOver', 'Maria']);
  });

  it('records Phase 10 finishers, not players who only reached Phase 10', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 9 }),
    ]);

    expect(next.players.map((p) => p.phase)).toEqual([10, 10]);
    expect(next.finisherIds).toEqual(['Haris']);
  });
});

describe('a shorter game', () => {
  function goOut(players: GameState['players']): GameState {
    const state = makeState({ players, finalPhase: 5 });
    return unwrap(discard(state, players[0].hand[0].id));
  }

  it('starts on Phase 10 by default and keeps the chosen final phase', () => {
    expect(unwrap(startGame(seats(2), 1)).finalPhase).toBe(10);
    expect(unwrap(startGame(seats(2), 1, 3)).finalPhase).toBe(3);
  });

  it.each([2, 11])('rejects %i as the final phase', (finalPhase) => {
    // @ts-expect-error: out-of-range phases are refused at runtime too.
    expect(startGame(seats(2), 1, finalPhase)).toEqual({
      ok: false,
      reason: 'Choose a final phase from 3 to 10.',
    });
  });

  it('moves a player from Phase 4 to the final Phase 5 without ending the game', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 4 }),
      makePlayer('Maria'),
    ]);

    expect(next.players[0].phase).toBe(5);
    expect([next.view, next.winnerId]).toEqual(['roundSummary', null]);
  });

  it('ends the game when a player completes the final phase', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 3 }),
      makePlayer('Maria', { hand: [num(2)], hasLaidDown: true, phase: 5 }),
    ]);

    expect([next.view, next.winnerId, next.finisherIds]).toEqual(['gameOver', 'Maria', ['Maria']]);
    expect(next.players[1].phase).toBe(5);
  });

  it('gives the win to the lower total when two players complete the final phase', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 5, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 5, score: 40 }),
    ]);

    expect([next.view, next.winnerId]).toEqual(['gameOver', 'Maria']);
  });

  it('starts a tiebreak on the final phase when the finishers tie', () => {
    const next = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 5, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 5, score: 95 }),
      makePlayer('Sam', { hand: [num(2)], phase: 2 }),
    ]);

    expect([next.view, next.isTiebreak]).toEqual(['roundSummary', true]);
    expect(next.players.map((p) => [p.phase, p.isSittingOut])).toEqual([
      [5, false],
      [5, false],
      [2, true],
    ]);
  });

  it('keeps the final phase from round to round and through the tiebreak deal', () => {
    const tied = goOut([
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 5, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 5, score: 95 }),
      makePlayer('Sam', { hand: [num(2)], phase: 2 }),
    ]);
    const tiebreak = unwrap(startNextRound(tied));

    expect(tiebreak.finalPhase).toBe(5);
    expect(tiebreak.players.map((p) => [p.phase, p.hand.length])).toEqual([
      [5, HAND_SIZE],
      [5, HAND_SIZE],
      [2, 0],
    ]);
  });

  it('gives a shorter game to the first tied player to go out in the tiebreak', () => {
    const players = [
      makePlayer('Haris', { hand: nums(1, 2), phase: 5, score: 100 }),
      makePlayer('Maria', { hand: [num(4)], phase: 5, score: 100 }),
      makePlayer('Sam', { phase: 2, isSittingOut: true }),
    ];
    const state = makeState({ players, isTiebreak: true, finalPhase: 5, currentPlayerIndex: 1 });
    const next = unwrap(discard(state, players[1].hand[0].id));

    expect([next.view, next.winnerId, next.finalPhase]).toEqual(['gameOver', 'Maria', 5]);
  });
});

describe('Phase 10 tiebreak', () => {
  function tiedGame(): GameState {
    const players = [
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 10, score: 95 }),
      makePlayer('Sam', { hand: [num(2)], phase: 4, score: 10 }),
    ];
    return unwrap(discard(makeState({ players, rngSeed: 3 }), players[0].hand[0].id));
  }

  it('sits out everyone but the tied players when the lowest totals tie', () => {
    const state = tiedGame();

    expect(state.players.map((p) => p.score)).toEqual([100, 100, 15]);
    expect(state.players.map((p) => p.isSittingOut)).toEqual([false, false, true]);
    expect([state.view, state.winnerId, state.isTiebreak]).toEqual(['roundSummary', null, true]);
  });

  it('keeps the tiebreak flag through the deal', () => {
    expect(unwrap(startNextRound(tiedGame())).isTiebreak).toBe(true);
  });

  it('deals the tiebreak round only to the tied players', () => {
    const state = unwrap(startNextRound(tiedGame()));

    expect(state.players.map((p) => p.hand.length)).toEqual([HAND_SIZE, HAND_SIZE, 0]);
    expect(state.players.map((p) => p.phase)).toEqual([10, 10, 4]);
    expect(state.players[state.currentPlayerIndex].isSittingOut).toBe(false);
    expect(allCards(state)).toHaveLength(DECK_SIZE);
  });

  it('never gives a turn to, or lets anyone skip, a player who sits out', () => {
    const tiebreak = unwrap(startNextRound(tiedGame()));
    const playing = { ...tiebreak, view: 'turn' as const, turnStep: 'play' as const };
    const current = playing.players[playing.currentPlayerIndex];
    const card = current.hand.find((c) => c.kind !== 'skip');
    if (card === undefined) {
      throw new Error('Hand has only Skips.');
    }
    const next = unwrap(discard(playing, card.id));

    expect(skipTargets(playing).map((p) => p.name)).not.toContain('Sam');
    expect(next.players[next.currentPlayerIndex].name).not.toBe('Sam');
    expect(next.currentPlayerIndex).not.toBe(playing.currentPlayerIndex);
  });

  it('gives the win to the first tied player to go out, whatever the scores', () => {
    const players = [
      makePlayer('Haris', { hand: [num(5)], phase: 10, score: 100 }),
      makePlayer('Maria', { hand: nums(1, 2), phase: 10, score: 100 }),
      makePlayer('Sam', { phase: 4, score: 10, isSittingOut: true }),
    ];
    const next = unwrap(discard(makeState({ players, isTiebreak: true }), players[0].hand[0].id));

    expect([next.view, next.winnerId]).toEqual(['gameOver', 'Haris']);
    expect(next.players[2].score).toBe(10);
  });

  it('scores the tied players as usual in the tiebreak round', () => {
    const players = [
      makePlayer('Haris', { hand: [num(5)], phase: 10, score: 100 }),
      makePlayer('Maria', { hand: nums(1, 2), phase: 10, score: 100 }),
      makePlayer('Sam', { phase: 4, score: 10, isSittingOut: true }),
    ];
    const next = unwrap(discard(makeState({ players, isTiebreak: true }), players[0].hand[0].id));

    expect(next.players.map((p) => p.score)).toEqual([100, 110, 10]);
  });

  it('starts with the first tied player left of the dealer, even if the dealer sits out', () => {
    const fromHaris = unwrap(startNextRound(tiedGame()));
    const fromSam = unwrap(startNextRound({ ...tiedGame(), dealerIndex: 1 }));

    expect(fromHaris.dealerIndex).toBe(0);
    expect(fromHaris.currentPlayerIndex).toBe(topIsSkip(fromHaris) ? 0 : 1);
    expect(fromSam.dealerIndex).toBe(2);
    expect(fromSam.currentPlayerIndex).toBe(topIsSkip(fromSam) ? 1 : 0);
  });

  it('passes a starting Skip to the other tied player, not to one who sits out', () => {
    let state: GameState | null = null;
    for (let seed = 1; seed < 5000 && state === null; seed++) {
      const next = unwrap(startNextRound({ ...tiedGame(), rngSeed: seed }));
      state = topIsSkip(next) ? next : null;
    }
    if (state === null) {
      throw new Error('No seed found.');
    }

    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players[1].wasSkippedThisRound).toBe(true);
    expect(skipTargets(state)).toEqual([]);
  });

  it('plays a tiebreak with everyone when every player is tied', () => {
    const players = [
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 10, score: 95 }),
    ];
    const tie = unwrap(discard(makeState({ players }), players[0].hand[0].id));
    expect([tie.view, tie.isTiebreak, tie.players.some((p) => p.isSittingOut)]).toEqual([
      'roundSummary',
      true,
      false,
    ]);

    // The other player also lays down Phase 10 and would win on points; going out first decides.
    const round = unwrap(startNextRound(tie));
    const current = round.players[round.currentPlayerIndex];
    const last = current.hand[0];
    const playing: GameState = {
      ...round,
      view: 'turn',
      turnStep: 'play',
      players: round.players.map((p) =>
        p.id === current.id
          ? { ...p, hand: [last], hasLaidDown: true, score: 500 }
          : { ...p, hasLaidDown: true, hand: [num(1)] }
      ),
    };
    const next = unwrap(
      discard(playing, last.id, round.players.find((p) => p.id !== current.id)?.id)
    );

    expect([next.view, next.winnerId]).toEqual(['gameOver', current.id]);
  });

  it('sits out a Phase 10 finisher whose total is higher than the tie', () => {
    const players = [
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 10, score: 95 }),
      makePlayer('Sam', { hand: [wild()], hasLaidDown: true, phase: 10, score: 90 }),
    ];
    const next = unwrap(discard(makeState({ players }), players[0].hand[0].id));

    expect(next.players.map((p) => [p.score, p.isSittingOut])).toEqual([
      [100, false],
      [100, false],
      [115, true],
    ]);
  });

  it('keeps every Phase 10 finisher on record through the tiebreak', () => {
    const players = [
      makePlayer('Haris', { hand: [num(5)], hasLaidDown: true, phase: 10, score: 100 }),
      makePlayer('Maria', { hand: [num(1)], hasLaidDown: true, phase: 10, score: 95 }),
      makePlayer('Sam', { hand: [wild()], hasLaidDown: true, phase: 10, score: 90 }),
    ];
    const tie = unwrap(discard(makeState({ players }), players[0].hand[0].id));
    const round = unwrap(startNextRound(tie));

    expect(tie.finisherIds).toEqual(['Haris', 'Maria', 'Sam']);
    expect(round.finisherIds).toEqual(['Haris', 'Maria', 'Sam']);
  });

  it("can't skip a player who sits out", () => {
    const s = skip();
    const players = [
      makePlayer('Haris', { hand: [s, num(1)] }),
      makePlayer('Maria'),
      makePlayer('Sam', { isSittingOut: true }),
    ];

    expect(discard(makeState({ players }), s.id, 'Sam')).toEqual({
      ok: false,
      reason: "Sam isn't playing this round.",
    });
  });
});

describe('startNextRound', () => {
  const summary = makeState({
    view: 'roundSummary',
    turnStep: 'done',
    dealerIndex: 2,
    round: 1,
    players: [
      makePlayer('Haris', {
        score: 20,
        phase: 2,
        hasLaidDown: true,
        laidGroups: [group('set', nums(4, 4, 4))],
      }),
      makePlayer('Maria', { score: 70, phase: 3, hand: nums(1, 2), isSkipped: true }),
      makePlayer('Sam', { score: 15, phase: 2, wasSkippedThisRound: true }),
    ],
  });

  it('moves the dealer one seat left and deals a fresh round', () => {
    const state = unwrap(startNextRound(summary));

    expect([state.round, state.dealerIndex]).toEqual([2, 0]);
    expect(state.currentPlayerIndex).toBe(topIsSkip(state) ? 2 : 1);
    expect(state.players.map((p) => [p.score, p.phase, p.hand.length])).toEqual([
      [20, 2, HAND_SIZE],
      [70, 3, HAND_SIZE],
      [15, 2, HAND_SIZE],
    ]);
    expect(state.players.some((p) => p.laidGroups.length > 0 || p.hasLaidDown || p.isSkipped)).toBe(
      false
    );
    expect(state.players.filter((p) => p.wasSkippedThisRound)).toHaveLength(
      topIsSkip(state) ? 1 : 0
    );
    expect([state.view, state.turnStep]).toEqual(['handoff', 'draw']);
  });

  it('is only allowed from the round summary', () => {
    expect(startNextRound({ ...summary, view: 'gameOver' }).ok).toBe(false);
    expect(startNextRound({ ...summary, view: 'turn' })).toEqual({
      ok: false,
      reason: 'The round is still being played.',
    });
  });
});
