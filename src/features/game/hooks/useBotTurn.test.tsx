import type { ReactNode } from 'react';

import { act, cleanup, renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { makeStore } from '@app/store';

import { BOT_STEP_DELAY_MS, localDecider, type BotDecider } from '../botDecider';
import { BOT_COPY } from '../constants';
import { makeGame, num, wild, withPlayer } from '../test/makeGame';
import { useBotTurn, type Deciders } from './useBotTurn';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
});

// Ana is a Jev bot and the top discard is a Wild, so her first move is a draw.
const game = withPlayer(makeGame([num(3), num(8, 'blue')], { discardPile: [wild()] }), 'Ana', {
  isBot: true,
  brain: 'jev',
});

function render(jev: BotDecider) {
  const store = makeStore({ game });
  const deciders: Deciders = { local: localDecider, jev };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  return { store, ...renderHook(() => useBotTurn(game, deciders), { wrapper }) };
}

describe('useBotTurn', () => {
  it('waits for both the pause and Jev’s answer before moving', async () => {
    let answer = () => {};
    const jev: BotDecider = () =>
      new Promise((resolve) => {
        answer = () => resolve({ move: { kind: 'draw', source: 'deck' }, isFallback: false });
      });
    const { store, result } = render(jev);

    await act(() => vi.advanceTimersByTimeAsync(BOT_STEP_DELAY_MS));
    expect(store.getState().game?.turnStep).toBe('draw');

    await act(async () => answer());
    expect(store.getState().game?.turnStep).toBe('play');
    expect(result.current).toBe(BOT_COPY.drewDeck('Ana'));
  });

  it('notes when the local bot stepped in for Jev', async () => {
    const jev: BotDecider = () => Promise.reject(new Error('offline'));
    const { result } = render(jev);

    await act(() => vi.advanceTimersByTimeAsync(BOT_STEP_DELAY_MS));
    expect(result.current).toBe(BOT_COPY.localFallback(BOT_COPY.tookDiscard('Ana', 'a Wild')));
  });

  it('notes the fallback when the engine refuses Jev’s move', async () => {
    const jev: BotDecider = () =>
      Promise.resolve({ move: { kind: 'discard', cardId: 'nope' }, isFallback: false });
    const { result } = render(jev);

    await act(() => vi.advanceTimersByTimeAsync(BOT_STEP_DELAY_MS));
    expect(result.current).toBe(BOT_COPY.localFallback(BOT_COPY.tookDiscard('Ana', 'a Wild')));
  });

  it('cancels the request when the turn screen goes away', async () => {
    const seen: { signal?: AbortSignal } = {};
    const jev: BotDecider = (_, signal) => {
      seen.signal = signal;
      return new Promise(() => {});
    };
    const { unmount } = render(jev);

    unmount();
    expect(seen.signal?.aborted).toBe(true);
  });
});
