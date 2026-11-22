import { describe, expect, it, vi } from 'vite-plus/test';

import { botView, chooseBotMove } from '@features/game-engine';

import { makeGame, num, wild } from '../test/makeGame';
import { JEV_ENDPOINT } from './constants';
import { makeJevDecider } from './jevDecider';

const signal = new AbortController().signal;
// Ana could draw either pile and Jev may say otherwise than the local bot (which takes the 4).
const drawView = botView(
  makeGame([num(4), num(4, 'blue'), num(9)], { discardPile: [num(4, 'green')] })
);

const reply = (body: unknown, status = 200) =>
  vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }))
  );

describe('jevDecider', () => {
  it('posts the bot’s view and plays Jev’s move', async () => {
    const send = reply({ move: { kind: 'draw', source: 'deck' } });

    const decision = await makeJevDecider(send)(drawView, signal);

    expect(decision).toEqual({ move: { kind: 'draw', source: 'deck' }, isFallback: false });
    expect(send).toHaveBeenCalledWith(JEV_ENDPOINT, expect.objectContaining({ method: 'POST' }));
    expect(send.mock.calls[0]?.[1].body).toBe(JSON.stringify({ view: drawView }));
  });

  it('falls back to the local bot on an error, a bad reply or no move', async () => {
    const local = { move: chooseBotMove(drawView), isFallback: true };
    const failing = [
      reply({ move: null }, 502),
      reply({ move: null }),
      reply({ move: { kind: 'fly' } }),
      reply({ move: { kind: 'hit', cardIds: ['red-4-a'], groupId: 'g1' } }),
      vi.fn(() => Promise.resolve(new Response('not json'))),
      vi.fn(() => Promise.reject(new DOMException('Aborted', 'AbortError'))),
    ];

    for (const send of failing) {
      expect(await makeJevDecider(send)(drawView, signal)).toEqual(local);
    }
  });

  it('passes cancellation on to the request and then plays locally', async () => {
    const send = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        })
    );
    const abort = new AbortController();
    const decided = makeJevDecider(send)(drawView, abort.signal);

    abort.abort();
    expect(await decided).toEqual({ move: chooseBotMove(drawView), isFallback: true });
  });

  it('lays down and hits without asking, and skips questions with one answer', async () => {
    const send = reply({ move: null });
    const decide = makeJevDecider(send);
    const complete = botView({
      ...makeGame([num(4), num(4), num(4), num(9), num(9), wild(), num(1)]),
      turnStep: 'play',
    });

    expect((await decide(complete, signal)).move.kind).toBe('layDown');
    expect((await decide({ ...drawView, canDrawDeck: false }, signal)).isFallback).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
