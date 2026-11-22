import type { BotMove } from '@features/game-engine';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const isStringList = (value: unknown) =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Checks the shape of a move that came over the network; the engine still checks it's legal. */
export function isBotMove(value: unknown): value is BotMove {
  if (!isRecord(value)) {
    return false;
  }
  switch (value.kind) {
    case 'draw':
      return value.source === 'deck' || value.source === 'discard';
    case 'layDown':
      return Array.isArray(value.slots) && value.slots.every(isStringList);
    case 'hit':
      return isStringList(value.cardIds) && typeof value.groupId === 'string';
    case 'discard':
      return (
        typeof value.cardId === 'string' &&
        (value.skipTargetId === undefined || typeof value.skipTargetId === 'string')
      );
    default:
      return false;
  }
}
