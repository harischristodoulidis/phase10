// @vitest-environment node
// jevServer only runs in the dev server, and the SDK refuses to start in a browser-like jsdom.
import { describe, expect, it, vi } from 'vite-plus/test';

import { botView } from '@features/game-engine';

import { makeGame, num } from '../test/makeGame';
import { answerJev, createJevClient } from './jevServer';

const view = botView(makeGame([num(4), num(9)], { discardPile: [num(4, 'green')] }));

function jevReturning(answers: unknown) {
  const fetch = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(
      new Response(JSON.stringify({ model: 'jev-test', answers, usage: {} }), {
        headers: { 'Content-Type': 'application/json' },
      })
    )
  );
  return { fetch, client: createJevClient('test-key', fetch) };
}

describe('answerJev', () => {
  it('sends the questions with the server’s key and answers with a move', async () => {
    const { fetch, client } = jevReturning({
      draw: {
        type: 'choice',
        choice: 'discard',
        confidence: 0.6,
        probabilities: { deck: 0.2, discard: 0.8 },
      },
    });

    expect(await answerJev(client, { view })).toEqual({
      move: { kind: 'draw', source: 'discard' },
    });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('https://api.typesafe.ai/v1/systemone');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('answers with no move for a malformed request, without calling Jev', async () => {
    const { fetch, client } = jevReturning({});

    expect(await answerJev(client, { view: { hand: 'nope' } })).toEqual({ move: null });
    expect(await answerJev(client, 'junk')).toEqual({ move: null });
    expect(fetch).not.toHaveBeenCalled();
  });
});
