import { SEAT_COLORS, type PlayerCount } from '@features/game-engine';

export const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const satisfies readonly PlayerCount[];
export const MAX_PLAYERS = SEAT_COLORS.length;
export const DEFAULT_PLAYER_COUNT: PlayerCount = 4;
export const MAX_NAME_LENGTH = 20;

export const SETUP_COPY = {
  title: 'Set up the game',
  pageTitle: 'Set up · Phase 10',
  intro:
    'Choose how many are playing and enter their names. Turns go in this order. Mark a seat as a bot to play against the computer.',
  backLink: 'Rules',
  countHeading: 'Number of players',
  namesHeading: 'Player names',
  finalPhaseHeading: 'Final phase',
  finalPhaseNote: (phase: number, label: string) => `Ends after Phase ${phase} · ${label}`,
  orderNote: 'Play order follows this list. The player after the dealer goes first.',
  dealsFirst: 'Deals first',
  summary: (count: number, botCount: number, firstPlayer: string) =>
    `${count} players${botCount === 0 ? '' : ` · ${botCount === 1 ? '1 bot' : `${botCount} bots`}`} · ${firstPlayer} starts Round 1 on Phase 1`,
  needsHuman: 'At least one player must be human.',
  startGame: 'Start game',
  placeholder: (seat: number) => `Player ${seat}`,
  botName: (seat: number) => `Bot ${seat}`,
  botNameTaken: (seat: number) => `Computer ${seat}`,
  nameLabel: (seat: number) => `Player ${seat} name`,
  botToggle: 'Bot',
  botToggleLabel: (seat: number) => `Player ${seat} is a bot`,
} as const;
