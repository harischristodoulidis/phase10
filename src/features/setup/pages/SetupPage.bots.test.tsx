import { cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { makeStore } from '@app/store';

import { SETUP_COPY } from '../constants';
import { SetupPage } from './SetupPage';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderPage() {
  const store = makeStore();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/setup']}>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/game" element={<h1>Game</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const botToggle = (seat: number) =>
  screen.getByRole('button', { name: SETUP_COPY.botToggleLabel(seat) });

describe('SetupPage with bots', () => {
  it('toggles a seat between human and bot', async () => {
    const store = renderPage();

    expect(botToggle(2).getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(botToggle(2));

    expect(botToggle(2).getAttribute('aria-pressed')).toBe('true');
    expect(store.getState().setup.bots.slice(0, 4)).toEqual([false, true, false, false]);
    expect(screen.getByPlaceholderText(SETUP_COPY.botName(2))).toBeTruthy();
  });

  it('starts against bots with their default names', async () => {
    const store = renderPage();
    await userEvent.click(
      within(screen.getByRole('group', { name: SETUP_COPY.countHeading })).getByRole('button', {
        name: '3',
      })
    );
    await userEvent.type(screen.getByLabelText(SETUP_COPY.nameLabel(1)), 'Haris');
    await userEvent.click(botToggle(2));
    await userEvent.click(botToggle(3));

    expect(screen.getByText(SETUP_COPY.summary(3, 2, 'Haris'))).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: SETUP_COPY.startGame }));

    const players = store.getState().game?.players ?? [];
    expect(players.map((p) => [p.name, p.isBot])).toEqual([
      ['Haris', false],
      ['Bot 2', true],
      ['Bot 3', true],
    ]);
  });

  it('needs at least one human player', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(botToggle(1));
    await userEvent.click(botToggle(2));

    expect(screen.getByText(SETUP_COPY.needsHuman)).toBeTruthy();
    expect(screen.getByRole('button', { name: SETUP_COPY.startGame })).toHaveProperty(
      'disabled',
      true
    );
  });
});
