import { describe, expect, it, vi } from 'vite-plus/test';

import { goOut, makeGame, num, skip, withPlayer } from '../test/makeGame';
import { JEV_MIN_CONFIDENCE, JEV_ROUNDS_ENDPOINT } from './constants';
import { hasRoundEnded, parseRoundReport, roundReport } from './roundLog';
import { logRoundEnd } from './roundLogger';

// Ana goes out after laying down; Ben is a Jev bot left holding a 5 and a Skip.
function lastTurn(phase: 1 | 10 = 1) {
  const game = withPlayer(makeGame([num(3)]), 'Ana', { hasLaidDown: true, phase });
  return withPlayer(game, 'Ben', { isBot: true, brain: 'jev', hand: [num(5), skip()] });
}

describe('roundReport', () => {
  it('records each player’s kind, the phase they tried, and how the round went', () => {
    const before = lastTurn();
    const report = roundReport(goOut(before), before);

    expect(report).toMatchObject({
      round: before.round,
      isTiebreak: false,
      isGameOver: false,
      winnerId: null,
      minConfidence: JEV_MIN_CONFIDENCE,
    });
    expect(report.players.slice(0, 2)).toEqual([
      {
        playerId: 'p1',
        kind: 'human',
        satOut: false,
        phase: 1,
        completedPhase: true,
        wentOut: true,
        points: 0,
        score: 0,
      },
      {
        playerId: 'p2',
        kind: 'jev',
        satOut: false,
        phase: 1,
        completedPhase: false,
        wentOut: false,
        points: 20,
        score: 20,
      },
    ]);
  });

  it('records the winner, and Phase 10 as the phase a finisher completed', () => {
    const before = lastTurn(10);
    const report = roundReport(goOut(before), before);

    expect(report).toMatchObject({ isGameOver: true, winnerId: 'p1' });
    expect(report.players[0]).toMatchObject({ phase: 10, completedPhase: true });
  });

  it('records the phase a player tried, even after laying down Phase 9', () => {
    const before = withPlayer(lastTurn(), 'Ana', { phase: 9 });
    const report = roundReport(goOut(before), before);

    expect(report).toMatchObject({ isGameOver: false });
    expect(report.players[0]).toMatchObject({ phase: 9, completedPhase: true });
  });

  it('lists every seat in a tiebreak, marking the players who sat it out', () => {
    const before = withPlayer({ ...lastTurn(), isTiebreak: true }, 'Cy', { isSittingOut: true });
    const report = roundReport(goOut(before), before);

    expect(report).toMatchObject({ isTiebreak: true, isGameOver: true, winnerId: 'p1' });
    expect(report.players.map((p) => [p.playerId, p.satOut])).toEqual([
      ['p1', false],
      ['p2', false],
      ['p3', true],
    ]);
  });
});

describe('hasRoundEnded', () => {
  it('is true only on the move from play to a summary', () => {
    const before = lastTurn();
    const ended = goOut(before);

    expect(hasRoundEnded(ended, before)).toBe(true);
    expect(hasRoundEnded(before, before)).toBe(false);
    expect(hasRoundEnded(ended, ended)).toBe(false);
    expect(hasRoundEnded(ended, null)).toBe(false);
  });

  it('fires on game over, and on a tied finish that leads to a tiebreak', () => {
    const winning = lastTurn(10);
    const tied = withPlayer(winning, 'Ben', { hasLaidDown: true, phase: 10, hand: [] });
    const tiebreak = goOut(tied);

    expect(hasRoundEnded(goOut(winning), winning)).toBe(true);
    expect(tiebreak).toMatchObject({ view: 'roundSummary', isTiebreak: true });
    expect(hasRoundEnded(tiebreak, tied)).toBe(true);
    expect(roundReport(tiebreak, tied)).toMatchObject({ isTiebreak: false, isGameOver: false });
  });
});

describe('parseRoundReport', () => {
  const before = lastTurn(10);
  const report = roundReport(goOut(before), before);

  it('keeps a real report as it is, without unknown fields', () => {
    expect(parseRoundReport({ ...report, gameName: 'x' })).toEqual(report);
  });

  it('refuses a report with a missing field, bad players or a stray winner', () => {
    const [first] = report.players;
    const bad: unknown[] = [
      null,
      { ...report, round: undefined },
      { ...report, round: 0 },
      { ...report, winnerId: 1 },
      { ...report, winnerId: 'p9' },
      { ...report, players: 'p1' },
      { ...report, players: report.players.slice(0, 1) },
      {
        ...report,
        players: Array.from({ length: 7 }, (_, i) => ({ ...first, playerId: `p${i}` })),
      },
      { ...report, players: [first, first] },
      { ...report, players: [{ ...first, phase: 11 }, ...report.players.slice(1)] },
      { ...report, players: [{ ...first, kind: 'robot' }, ...report.players.slice(1)] },
    ];

    expect(bad.map(parseRoundReport)).toEqual(bad.map(() => null));
  });
});

describe('logRoundEnd', () => {
  const ok = () => vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response()));

  it('posts the round report to the dev server once the round ends', () => {
    const send = ok();
    const before = lastTurn();
    const ended = goOut(before);

    logRoundEnd(ended, before, send, true);

    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe(JEV_ROUNDS_ENDPOINT);
    const body = typeof init?.body === 'string' ? init.body : '';
    expect(JSON.parse(body)).toEqual(roundReport(ended, before));
  });

  it('posts nothing mid-round or when Jev isn’t available', () => {
    const send = ok();
    const before = lastTurn();

    logRoundEnd(before, before, send, true);
    logRoundEnd(goOut(before), before, send, false);

    expect(send).not.toHaveBeenCalled();
  });

  it('drops a report the dev server couldn’t take', async () => {
    const send = vi.fn(() => Promise.reject(new Error('offline')));
    const before = lastTurn();

    expect(() => logRoundEnd(goOut(before), before, send, true)).not.toThrow();
    await expect(send.mock.results[0]?.value).rejects.toThrow('offline');
  });
});
