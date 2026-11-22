import type { PlayerCount } from '@features/game-engine';

import { MAX_PLAYERS, PLAYER_COUNTS } from './constants';
import type { SetupState } from './types';

function isPlayerCount(value: unknown): value is PlayerCount {
  return PLAYER_COUNTS.some((count) => count === value);
}

function isSeatList(value: unknown, isItem: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.length === MAX_PLAYERS && value.every(isItem);
}

// Setups saved before computer players existed have only human seats.
export function upgradeSavedSetup(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || 'bots' in value) {
    return value;
  }
  return { ...value, bots: Array.from({ length: MAX_PLAYERS }, () => false) };
}

export function isSetupState(value: unknown): value is SetupState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('playerCount' in value) || !('names' in value) || !('bots' in value)) {
    return false;
  }
  const { playerCount, names, bots } = value;
  return (
    isPlayerCount(playerCount) &&
    isSeatList(names, (name) => typeof name === 'string') &&
    isSeatList(bots, (bot) => typeof bot === 'boolean')
  );
}
