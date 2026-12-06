import { createSelector } from '@reduxjs/toolkit';

import type { RootState } from '@app/store';
import { isJevAvailable } from '@features/game';
import type { BotBrain, PhaseNumber, PlayerCount, Seat } from '@features/game-engine';

import { SETUP_COPY } from './constants';

export const selectPlayerCount = (state: RootState): PlayerCount => state.setup.playerCount;

export const selectFinalPhase = (state: RootState): PhaseNumber => state.setup.finalPhase;

const selectNames = (state: RootState) => state.setup.names;

const selectBots = (state: RootState) => state.setup.bots;

export const selectActiveNames = createSelector([selectNames, selectPlayerCount], (names, count) =>
  names.slice(0, count)
);

export const selectActiveBots = createSelector([selectBots, selectPlayerCount], (bots, count) =>
  bots.slice(0, count)
);

// A bot seat left blank gets a default name that no other seat already uses.
function defaultBotName(seat: number, taken: readonly string[]): string {
  const name = SETUP_COPY.botName(seat + 1);
  return taken.includes(name) ? SETUP_COPY.botNameTaken(seat + 1) : name;
}

// Every bot asks Jev when this build can reach it, and plays locally otherwise.
const BOT_BRAIN: BotBrain = isJevAvailable ? 'jev' : 'local';

export const selectActiveSeats = createSelector(
  [selectActiveNames, selectActiveBots],
  (names, bots): Seat[] => {
    const typed = names.map((name) => name.trim());
    return typed.map((name, seat) => {
      const isBot = bots[seat] ?? false;
      return {
        name: name === '' && isBot ? defaultBotName(seat, typed) : name,
        isBot,
        brain: isBot ? BOT_BRAIN : 'local',
      };
    });
  }
);

export const selectCanStart = (state: RootState): boolean => {
  const seats = selectActiveSeats(state);
  return seats.every((seat) => seat.name !== '') && seats.some((seat) => !seat.isBot);
};
