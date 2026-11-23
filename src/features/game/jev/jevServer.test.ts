// @vitest-environment node
// jevServer only runs in the dev server, and the SDK refuses to start in a browser-like jsdom.
import { describe, expect, it, vi } from 'vite-plus/test';

import { botView } from '@features/game-engine';

import { makeGame, num } from '../test/makeGame';
import { answerJev, createJevClient } from './jevServer';

const view = botView(makeGame([num(4), num(9)], { discardPile: [num(4, 'green')] }));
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
      outcome: 'played',
      questions: [
        {
          key: 'draw',
          options: 2,
          choice: 'discard pile (green 4)',
          confidence: 0.6,
          probability: 0.8,
          passed: true,
        },
      ],
      error: null,
      model: 'jev-test',
      inputTokens: 310,
    });
  });

  it('logs an unsure answer, which leaves the move to the local bot', async () => {
    const { client } = jevReturning(drawAnswer(0.3));
    const response = await answerJev(client, { view }, undefined, meta);

    expect(response.reply).toEqual({ move: null });
    expect(response.log).toMatchObject({ outcome: 'unsure', questions: [{ passed: false }] });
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
