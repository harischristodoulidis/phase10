import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  isFinalPhase,
  LAST_PHASE,
  type PhaseNumber,
  type PlayerCount,
} from '@features/game-engine';

import { DEFAULT_PLAYER_COUNT, MAX_PLAYERS } from './constants';
import type { SetupState } from './types';

const initialState: SetupState = {
  playerCount: DEFAULT_PLAYER_COUNT,
  names: Array.from({ length: MAX_PLAYERS }, () => ''),
  bots: Array.from({ length: MAX_PLAYERS }, () => false),
  finalPhase: LAST_PHASE,
};

function isSeat(seat: number): boolean {
  return Number.isInteger(seat) && seat >= 0 && seat < MAX_PLAYERS;
}

export const setupSlice = createSlice({
  name: 'setup',
  initialState,
  reducers: {
    playerCountChanged(state, action: PayloadAction<PlayerCount>) {
      state.playerCount = action.payload;
    },
    playerNameChanged(state, action: PayloadAction<{ seat: number; name: string }>) {
      const { seat, name } = action.payload;
      if (isSeat(seat)) {
        state.names[seat] = name;
      }
    },
    playerBotToggled(state, action: PayloadAction<number>) {
      const seat = action.payload;
      if (isSeat(seat)) {
        state.bots[seat] = !state.bots[seat];
      }
    },
    finalPhaseChanged(state, action: PayloadAction<PhaseNumber>) {
      if (isFinalPhase(action.payload)) {
        state.finalPhase = action.payload;
      }
    },
    setupReset() {
      return initialState;
    },
  },
});

export const {
  finalPhaseChanged,
  playerBotToggled,
  playerCountChanged,
  playerNameChanged,
  setupReset,
} = setupSlice.actions;
export const setupReducer = setupSlice.reducer;
