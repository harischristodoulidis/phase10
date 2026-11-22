import { cleanup, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { installDialogStubs } from '@ui/dialogStubs';

import { HINTS, SKIP_COPY, TURN_COPY } from '../constants';
import { makeGame, num, skip, withPlayer } from '../test/makeGame';
import { renderGame } from '../test/renderGame';

beforeEach(installDialogStubs);
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

// Ana plays alone against the bot Ben.
function versusBot() {
  const game = withPlayer(makeGame([skip(), num(2), num(3)], { turnStep: 'play' }), 'Ben', {
    isBot: true,
  });
  return { ...game, players: game.players.slice(0, 2), dealerIndex: 1 };
}

describe('TurnPage against a bot', () => {
  it('starts the next turn clean when a Skip brings the play straight back', async () => {
    const store = renderGame(versusBot());

    await click('Skip');
    await click(TURN_COPY.discardLabel('Skip'));
    const dialog = screen.getByRole('dialog', { name: SKIP_COPY.title });
    await userEvent.click(within(dialog).getByRole('button', { name: /Ben/ }));
    await click(TURN_COPY.nextPlayer);

    const game = store.getState().game;
    expect([game?.currentPlayerIndex, game?.view, game?.turnStep]).toEqual([0, 'turn', 'draw']);
    // The played Skip now tops the discard pile, so only the draw pile is open.
    expect(screen.getByRole('status').textContent).toBe(HINTS.skipOnDiscard);
    expect(screen.getByRole('list', { name: TURN_COPY.hand(2) })).toBeTruthy();
    const lastAction = TURN_COPY.lastAction("Ana skipped Ben · Ben's turn was skipped");
    expect(screen.getByText(lastAction)).toBeTruthy();

    await click(TURN_COPY.drawPileAction);
    expect(store.getState().game?.turnStep).toBe('play');
  });
});
