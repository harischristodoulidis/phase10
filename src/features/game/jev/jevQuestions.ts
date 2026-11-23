import type { ChoiceQuestion, ChoiceResponse } from '@typesafe-ai/sdk';

import {
  canHit,
  cardPoints,
  discardOptions,
  drawOptions,
  missingAfterTaking,
  skipOptions,
  type BotMove,
  type BotView,
  type Card,
} from '@features/game-engine';

import { cardName } from '../cardView';
import { JEV_MIN_CONFIDENCE } from './constants';
import { jevState } from './jevState';

export type JevQuestions = Record<string, ChoiceQuestion>;
export type JevAnswers = Readonly<Record<string, ChoiceResponse | undefined>>;
export type JevRequest = { state: string; questions: JevQuestions };

const short = (missing: number) =>
  missing === 0 ? 'completes your phase' : `leaves you ${missing} short of your phase`;

function takeText(view: BotView, card: Card): string {
  const effect = view.hasLaidDown
    ? view.table.some((group) => canHit(group, card))
      ? 'it fits a group on the table'
      : 'it fits no group on the table'
    : short(missingAfterTaking(view, card));
  return `Take the ${cardName(card)} from the discard pile: ${effect}`;
}

function drawQuestion(view: BotView): ChoiceQuestion | null {
  const top = view.topDiscard;
  if (top === null || drawOptions(view).length < 2) {
    return null;
  }
  return {
    type: 'choice',
    instructions: 'Which pile should you draw from?',
    criteria: { deck: 'Draw an unknown card from the draw pile', discard: takeText(view, top) },
  };
}

function discardQuestion(view: BotView): ChoiceQuestion | null {
  const options = discardOptions(view);
  if (options.length < 2) {
    return null;
  }
  const describe = (card: Card, missing: number) =>
    card.kind === 'skip'
      ? 'Skip: an opponent loses their next turn'
      : `${cardName(card)} (${cardPoints(card)} points if left in hand)${view.hasLaidDown ? '' : `: ${short(missing)}`}`;
  return {
    type: 'choice',
    instructions: 'Which card should you discard to end your turn?',
    criteria: Object.fromEntries(options.map((o) => [o.card.id, describe(o.card, o.missingAfter)])),
  };
}

function skipQuestion(view: BotView): ChoiceQuestion | null {
  const targets = skipOptions(view);
  if (!view.hand.some((card) => card.kind === 'skip') || targets.length < 2) {
    return null;
  }
  return {
    type: 'choice',
    instructions: 'If you discard your Skip, which opponent should lose their next turn?',
    criteria: Object.fromEntries(
      targets.map((o) => [
        o.id,
        `${o.name}: Phase ${o.phase}, ${o.handSize} cards, ${o.hasLaidDown ? 'laid down' : 'not down yet'}`,
      ])
    ),
  };
}

/** The questions for a draw or a discard, or null when there's nothing to choose. */
export function jevRequest(view: BotView): JevRequest | null {
  const entries =
    view.turnStep === 'draw'
      ? [['draw', drawQuestion(view)] as const]
      : [['discard', discardQuestion(view)] as const, ['skipTarget', skipQuestion(view)] as const];
  const questions: JevQuestions = {};
  for (const [key, question] of entries) {
    if (question !== null) {
      questions[key] = question;
    }
  }
  return Object.keys(questions).length === 0 ? null : { state: jevState(view), questions };
}

// The chosen label, if it's one of the options and Jev is confident enough in it.
export function confident(
  answer: ChoiceResponse | undefined,
  labels: readonly string[]
): string | null {
  if (answer === undefined || !labels.includes(answer.choice)) {
    return null;
  }
  return answer.confidence >= JEV_MIN_CONFIDENCE ? answer.choice : null;
}

/**
 * Jev's answers as a move, or null when any choice Jev was asked about can't be trusted, so the
 * local bot makes the whole move. A choice with a single option isn't asked and needs no answer.
 */
export function jevMove(view: BotView, answers: JevAnswers): BotMove | null {
  if (view.turnStep === 'draw') {
    const source = drawOptions(view).find(
      (s) => s === confident(answers.draw, ['deck', 'discard'])
    );
    return source === undefined ? null : { kind: 'draw', source };
  }
  const ids = view.hand.map((card) => card.id);
  const cardId = ids.length === 1 ? ids[0] : confident(answers.discard, ids);
  const card = view.hand.find((c) => c.id === cardId);
  if (card === undefined) {
    return null;
  }
  if (card.kind !== 'skip') {
    return { kind: 'discard', cardId: card.id };
  }
  const targets = skipOptions(view).map((o) => o.id);
  const target = targets.length <= 1 ? targets[0] : confident(answers.skipTarget, targets);
  return target === null ? null : { kind: 'discard', cardId: card.id, skipTargetId: target };
}
