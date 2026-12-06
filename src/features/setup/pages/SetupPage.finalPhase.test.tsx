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

function buttonIn(heading: string, name: string) {
  return within(screen.getByRole('group', { name: heading })).getByRole('button', { name });
}

const finalPhaseButton = (name: string) => buttonIn(SETUP_COPY.finalPhaseHeading, name);

describe('SetupPage final phase', () => {
  it('ends on Phase 10 unless another final phase is picked', async () => {
    const store = renderPage();
    expect(finalPhaseButton('10').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(SETUP_COPY.finalPhaseNote(10, '1 set of 4 + 1 set of 3'))).toBeTruthy();

    await userEvent.click(finalPhaseButton('7'));

    expect(finalPhaseButton('7').getAttribute('aria-pressed')).toBe('true');
    expect(finalPhaseButton('10').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(SETUP_COPY.finalPhaseNote(7, '2 sets of 4'))).toBeTruthy();
    expect(store.getState().setup.finalPhase).toBe(7);
  });

  it('offers final phases 3 to 10', () => {
    renderPage();
    const group = screen.getByRole('group', { name: SETUP_COPY.finalPhaseHeading });
    const labels = within(group)
      .getAllByRole('button')
      .map((button) => button.textContent);

    expect(labels).toEqual(['3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('starts the game with the chosen final phase', async () => {
    const store = renderPage();
    await userEvent.click(buttonIn(SETUP_COPY.countHeading, '2'));
    await userEvent.type(screen.getByLabelText(SETUP_COPY.nameLabel(1)), 'Haris');
    await userEvent.type(screen.getByLabelText(SETUP_COPY.nameLabel(2)), 'Maria');
    await userEvent.click(finalPhaseButton('3'));
    await userEvent.click(screen.getByRole('button', { name: SETUP_COPY.startGame }));

    expect(store.getState().game?.finalPhase).toBe(3);
  });
});
