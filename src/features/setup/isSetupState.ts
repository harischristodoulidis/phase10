import { isFinalPhase, LAST_PHASE, type PlayerCount } from '@features/game-engine';

import { MAX_PLAYERS, PLAYER_COUNTS } from './constants';
import type { SetupState } from './types';

function isPlayerCount(value: unknown): value is PlayerCount {
  return PLAYER_COUNTS.some((count) => count === value);
}

function isSeatList(value: unknown, isItem: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.length === MAX_PLAYERS && value.every(isItem);
}

// Setups saved before computer players existed have only human seats, and setups saved
// before the final phase could be chosen play to Phase 10.
export function upgradeSavedSetup(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || ('bots' in value && 'finalPhase' in value)) {
    return value;
  }
  return {
    bots: Array.from({ length: MAX_PLAYERS }, () => false),
    finalPhase: LAST_PHASE,
    ...value,
  };
}

export function isSetupState(value: unknown): value is SetupState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (
    !('playerCount' in value) ||
    !('names' in value) ||
    !('bots' in value) ||
    !('finalPhase' in value)
  ) {
    return false;
  }
  const { playerCount, names, bots, finalPhase } = value;
  return (
    isPlayerCount(playerCount) &&
    isFinalPhase(finalPhase) &&
    isSeatList(names, (name) => typeof name === 'string') &&
    isSeatList(bots, (bot) => typeof bot === 'boolean')
  );
}
