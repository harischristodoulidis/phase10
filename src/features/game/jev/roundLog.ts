import { currentPlayer, handPoints, type GameState, type Player } from '@features/game-engine';

import { JEV_MIN_CONFIDENCE } from './constants';

// One line of logs/jev-rounds.jsonl: how each player did in a round, and the winner once the
// game is over. It's how often Jev bots finish phases and win, next to humans and local bots.

export type PlayerKind = 'human' | 'local' | 'jev';

const KINDS = ['human', 'local', 'jev'] as const satisfies readonly PlayerKind[];

export type RoundPlayerLog = {
  playerId: string;
  kind: PlayerKind;
  satOut: boolean;
  phase: number;
  completedPhase: boolean;
  wentOut: boolean;
  points: number;
  score: number;
};

export type RoundReport = {
  round: number;
  isTiebreak: boolean;
  isGameOver: boolean;
  winnerId: string | null;
  minConfidence: number;
  players: RoundPlayerLog[];
};

export type RoundLogEntry = RoundReport & { id: string; at: string };

const kindOf = (player: Player): PlayerKind => (player.isBot ? player.brain : 'human');

/**
 * The round that just ended, read from the state after endRound and the state before it.
 * The state before holds the phase each player tried, whether the round was a tiebreak, and
 * who sat it out. Every seat is listed, so a game-over line counts every seat in the game.
 */
export function roundReport(game: GameState, before: GameState): RoundReport {
  const wentOut = currentPlayer(game).id;
  const earlier = new Map(before.players.map((p) => [p.id, p]));
  return {
    round: game.round,
    isTiebreak: before.isTiebreak,
    isGameOver: game.view === 'gameOver',
    winnerId: game.winnerId,
    minConfidence: JEV_MIN_CONFIDENCE,
    players: game.players.map((player) => ({
      playerId: player.id,
      kind: kindOf(player),
      satOut: earlier.get(player.id)?.isSittingOut ?? false,
      phase: earlier.get(player.id)?.phase ?? player.phase,
      completedPhase: player.hasLaidDown,
      wentOut: player.id === wentOut,
      points: handPoints(player.hand),
      score: player.score,
    })),
  };
}

/** True when the state just moved from play into a round summary or the game-over screen. */
export function hasRoundEnded(game: GameState | null, before: GameState | null): boolean {
  const isOver = (state: GameState) => state.view === 'roundSummary' || state.view === 'gameOver';
  return game !== null && before !== null && isOver(game) && !isOver(before);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const isCount = (value: unknown, min = 0, max = Infinity): value is number =>
  Number.isInteger(value) && typeof value === 'number' && value >= min && value <= max;

function parsePlayer(value: unknown): RoundPlayerLog | null {
  if (
    !isRecord(value) ||
    typeof value.playerId !== 'string' ||
    typeof value.satOut !== 'boolean' ||
    !isCount(value.phase, 1, 10) ||
    typeof value.completedPhase !== 'boolean' ||
    typeof value.wentOut !== 'boolean' ||
    !isCount(value.points) ||
    !isCount(value.score)
  ) {
    return null;
  }
  const kind = KINDS.find((k) => k === value.kind);
  return kind === undefined
    ? null
    : {
        playerId: value.playerId,
        kind,
        satOut: value.satOut,
        phase: value.phase,
        completedPhase: value.completedPhase,
        wentOut: value.wentOut,
        points: value.points,
        score: value.score,
      };
}

function parsePlayers(value: unknown): RoundPlayerLog[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > 6) {
    return null;
  }
  const players: RoundPlayerLog[] = [];
  for (const item of value) {
    const player = parsePlayer(item);
    if (player === null || players.some((p) => p.playerId === player.playerId)) {
      return null;
    }
    players.push(player);
  }
  return players;
}

/**
 * A report posted by the browser, rebuilt with only its known fields, or null when it isn't
 * one. The dev server writes only what this returns.
 */
export function parseRoundReport(value: unknown): RoundReport | null {
  if (
    !isRecord(value) ||
    !isCount(value.round, 1) ||
    typeof value.isTiebreak !== 'boolean' ||
    typeof value.isGameOver !== 'boolean' ||
    !(value.winnerId === null || typeof value.winnerId === 'string') ||
    typeof value.minConfidence !== 'number'
  ) {
    return null;
  }
  const players = parsePlayers(value.players);
  const winnerId = value.winnerId;
  if (players === null || (winnerId !== null && !players.some((p) => p.playerId === winnerId))) {
    return null;
  }
  return {
    round: value.round,
    isTiebreak: value.isTiebreak,
    isGameOver: value.isGameOver,
    winnerId,
    minConfidence: value.minConfidence,
    players,
  };
}
