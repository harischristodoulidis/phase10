import type { PhaseNumber, PlayerCount } from '@features/game-engine';

export type SetupState = {
  playerCount: PlayerCount;
  names: string[];
  bots: boolean[];
  finalPhase: PhaseNumber;
};
