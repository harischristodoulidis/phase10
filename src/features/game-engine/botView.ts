import { skipTargets } from './skip';
import { currentPlayer } from './turnState';
import type { Card, GameState, Group, PhaseNumber, TurnStep } from './types';

export type BotOpponent = {
  id: string;
  name: string;
  handSize: number;
  phase: PhaseNumber;
  hasLaidDown: boolean;
  canBeSkipped: boolean;
};

export type TableGroup = Group & { ownerId: string };

/** Everything a bot may know on its turn: what a player at the table could see. */
export type BotView = {
  playerId: string;
  phase: PhaseNumber;
  hand: Card[];
  hasLaidDown: boolean;
  turnStep: TurnStep;
  topDiscard: Card | null;
  canDrawDeck: boolean;
  table: TableGroup[];
  opponents: BotOpponent[];
};

export function botView(state: GameState): BotView {
  const player = currentPlayer(state);
  const targets = new Set(skipTargets(state).map((p) => p.id));
  return {
    playerId: player.id,
    phase: player.phase,
    hand: [...player.hand],
    hasLaidDown: player.hasLaidDown,
    turnStep: state.turnStep,
    topDiscard: state.discardPile.at(-1) ?? null,
    canDrawDeck: state.drawPile.length > 0 || state.discardPile.length > 1,
    table: state.players.flatMap((p) => p.laidGroups.map((g) => ({ ...g, ownerId: p.id }))),
    opponents: state.players
      .filter((p) => p.id !== player.id && !p.isSittingOut)
      .map((p) => ({
        id: p.id,
        name: p.name,
        handSize: p.hand.length,
        phase: p.phase,
        hasLaidDown: p.hasLaidDown,
        canBeSkipped: targets.has(p.id),
      })),
  };
}
