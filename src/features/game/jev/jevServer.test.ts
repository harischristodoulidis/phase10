// @vitest-environment node
// jevServer only runs in the dev server, and the SDK refuses to start in a browser-like jsdom.
import { describe, expect, it, vi } from 'vite-plus/test';

import { botView } from '@features/game-engine';

import { makeGame, num, skip } from '../test/makeGame';
import { JEV_MIN_CONFIDENCE } from './constants';
import { answerJev, createJevClient, handleRoundReport } from './jevServer';

// Two pairs for Phase 1 (two sets of three): the green 4 on the discard pile helps.
const hand = [num(4), num(4, 'blue'), num(9), num(9, 'blue'), num(1), num(2)];
const view = botView(makeGame(hand, { discardPile: [num(4, 'green')] }));
const meta = () => ({ id: 'r1', at: '2026-11-22T20:00:00.000Z', durationMs: 120 });

function jevReturning(answers: unknown, status = 200) {
  const fetch = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(
      new Response(JSON.stringify({ model: 'jev-test', answers, usage: { input_tokens: 310 } }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })
    )
  );
  return { fetch, client: createJevClient('test-key', fetch) };
}

const drawAnswer = (confidence: number) => ({
  draw: {
    type: 'choice',
    choice: 'discard',
    confidence,
    probabilities: { deck: 0.2, discard: 0.8 },
  },
});

describe('answerJev', () => {
  it('sends the questions with the server’s key and answers with a move', async () => {
    const { fetch, client } = jevReturning(drawAnswer(0.6));

    const response = await answerJev(client, { view }, undefined, meta);

    expect(response.reply).toEqual({ move: { kind: 'draw', source: 'discard' } });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('https://api.typesafe.ai/v1/systemone');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('logs a played decision with its choice in words and its confidence', async () => {
    const { client } = jevReturning(drawAnswer(0.6));

    expect((await answerJev(client, { view }, undefined, meta)).log).toEqual({
      id: 'r1',
      at: '2026-11-22T20:00:00.000Z',
      durationMs: 120,
      playerId: 'p1',
      step: 'draw',
      minConfidence: JEV_MIN_CONFIDENCE,
      outcome: 'played',
      questions: [
        {
          key: 'draw',
          options: 2,
          choice: 'discard pile (green 4)',
          confidence: 0.6,
          probability: 0.8,
          passed: true,
          localChoice: 'discard pile (green 4)',
          matchesLocal: true,
          mistake: null,
        },
      ],
      error: null,
      model: 'jev-test',
      inputTokens: 310,
    });
  });

  it('logs an unsure answer, which leaves the move to the local bot', async () => {
    const { client } = jevReturning(drawAnswer(JEV_MIN_CONFIDENCE - 0.1));
    const response = await answerJev(client, { view }, undefined, meta);

    expect(response.reply).toEqual({ move: null });
    expect(response.log).toMatchObject({ outcome: 'unsure', questions: [{ passed: false }] });
  });

  it('logs a pick that goes against the phase as a mistake, next to the local bot’s pick', async () => {
    const { client } = jevReturning({
      draw: { type: 'choice', choice: 'deck', confidence: 0.9, probabilities: { deck: 0.95 } },
    });

    expect((await answerJev(client, { view }, undefined, meta)).log?.questions).toMatchObject([
      {
        choice: 'draw pile',
        localChoice: 'discard pile (green 4)',
        matchesLocal: false,
        mistake: expect.stringContaining('Passed on the green 4'),
      },
    ]);
  });

  it('doesn’t judge a Skip target when Jev threw away another card', async () => {
    const s = skip();
    const withSkip = botView({ ...makeGame([num(4), num(9), s]), turnStep: 'play' });
    const four = withSkip.hand[0]?.id ?? '';
    const { client } = jevReturning({
      discard: { type: 'choice', choice: four, confidence: 0.9, probabilities: { [four]: 0.9 } },
      skipTarget: { type: 'choice', choice: 'p3', confidence: 0.9, probabilities: { p3: 0.9 } },
    });

    const log = (await answerJev(client, { view: withSkip }, undefined, meta)).log;
    expect(log?.questions.find((q) => q.key === 'skipTarget')).toMatchObject({
      matchesLocal: null,
      mistake: null,
    });
    expect(log?.questions.find((q) => q.key === 'discard')?.matchesLocal).toEqual(
      expect.any(Boolean)
    );
  });

  it('logs a question Jev left unanswered as no answer, not as a pile', async () => {
    const { client } = jevReturning({});
    const response = await answerJev(client, { view }, undefined, meta);

    expect(response.reply).toEqual({ move: null });
    expect(response.log).toMatchObject({
      outcome: 'unsure',
      questions: [{ key: 'draw', choice: 'no answer', passed: false }],
    });
  });

  it('logs a failure with its reason, and a cancelled request without one', async () => {
    const { client } = jevReturning({ error: 'bad key' }, 401);
    const failed = await answerJev(client, { view }, undefined, meta);
    const abort = new AbortController();
    abort.abort();
    const cancelled = await answerJev(client, { view }, abort.signal, meta);

    expect(failed.status).toBe(502);
    expect(failed.log).toMatchObject({ outcome: 'failed', questions: [] });
    expect(failed.log?.error).toContain('401');
    expect(cancelled.log).toMatchObject({ outcome: 'cancelled', error: null });
  });

  it('answers with no move for a malformed request, without calling Jev or logging', async () => {
    const { fetch, client } = jevReturning({});

    expect(await answerJev(client, { view: { hand: 'nope' } })).toEqual({
      status: 200,
      reply: { move: null },
      log: null,
    });
    expect((await answerJev(client, 'junk')).log).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('handleRoundReport', () => {
  const roundMeta = () => ({ id: 'g1', at: '2026-11-22T20:00:00.000Z' });
  const player = {
    playerId: 'p2',
    kind: 'jev',
    satOut: false,
    phase: 3,
    completedPhase: true,
    wentOut: false,
    points: 15,
    score: 40,
  };
  const report = {
    round: 4,
    isTiebreak: false,
    isGameOver: false,
    winnerId: null,
    minConfidence: 0.3,
    players: [player, { ...player, playerId: 'p1', kind: 'human' }],
  };

  it('stamps a round report with an id and time, keeping only its known fields', () => {
    const posted = {
      ...report,
      id: 'spoofed',
      players: report.players.map((p) => ({ ...p, name: 'Ann' })),
    };

    expect(handleRoundReport(posted, roundMeta)).toEqual({
      id: 'g1',
      at: roundMeta().at,
      ...report,
    });
  });

  it('refuses anything that isn’t a round report', () => {
    expect(handleRoundReport('junk', roundMeta)).toBeNull();
    expect(handleRoundReport({ ...report, players: [{ ...player, kind: 'robot' }] })).toBeNull();
  });
});
