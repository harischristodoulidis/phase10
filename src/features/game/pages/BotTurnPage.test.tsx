import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { installDialogStubs } from '@ui/dialogStubs';

import { BOT_STEP_DELAY_MS } from '../botDecider';
import { BOT_COPY, TURN_COPY } from '../constants';
import { makeGame, num, wild, withPlayer } from '../test/makeGame';
import { renderGame } from '../test/renderGame';

beforeEach(() => {
  installDialogStubs();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
});

const step = () => act(() => vi.advanceTimersByTimeAsync(BOT_STEP_DELAY_MS));

// Ana is a bot; Ben and Cy are human, so Ben gets the handoff after her turn.
function botGame(hand = [num(3), num(8, 'blue')]) {
  return withPlayer(makeGame(hand, { discardPile: [wild()] }), 'Ana', { isBot: true });
}

describe('BotTurnPage', () => {
  it('shows the bot’s turn with its hand face down', () => {
    renderGame(botGame());

    expect(screen.getByRole('heading', { level: 1, name: 'Ana' })).toBeTruthy();
    expect(screen.getByText(BOT_COPY.eyebrow)).toBeTruthy();
    expect(screen.getByText(BOT_COPY.hiddenHand('Ana', 2))).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(BOT_COPY.thinking('Ana'));
    expect(screen.queryByRole('button', { name: /red 3/ })).toBeNull();
    expect(screen.queryByRole('button', { name: TURN_COPY.nextPlayer })).toBeNull();
  });

  it('plays one move per pause and says what it did', async () => {
    const store = renderGame(botGame());

    await step();
    expect(screen.getByRole('status').textContent).toBe(BOT_COPY.tookDiscard('Ana', 'a Wild'));
    expect(store.getState().game?.turnStep).toBe('play');

    await step();
    expect(store.getState().game?.currentPlayerIndex).toBe(1);
    expect(store.getState().game?.view).toBe('handoff');
    expect(screen.getByRole('heading', { name: 'Pass to Ben' })).toBeTruthy();
  });

  it('hands straight to the only human, who sees the bot’s last move', async () => {
    let game = withPlayer(botGame(), 'Ben', { isBot: true });
    game = withPlayer(game, 'Cy', { isBot: false });
    const store = renderGame({ ...game, discardPile: [num(11, 'green')] });
    const isCysTurn = () => store.getState().game?.currentPlayerIndex === 2;

    for (let moves = 0; moves < 30 && !isCysTurn(); moves++) {
      await step();
    }

    expect(store.getState().game?.view).toBe('turn');
    expect(screen.getByRole('heading', { level: 1, name: 'Cy' })).toBeTruthy();
    expect(screen.getByText(TURN_COPY.eyebrow)).toBeTruthy();
    expect(screen.getByText(/^Last move: Ben/)).toBeTruthy();
  });
});
