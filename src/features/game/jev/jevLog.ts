import type { ChoiceResponse } from '@typesafe-ai/sdk';

import type { BotView } from '@features/game-engine';

import { cardName } from '../cardView';
import { JEV_MIN_CONFIDENCE } from './constants';
import { confident, type JevQuestions } from './jevQuestions';
import { localLabel, mistakeOf } from './jevReview';

// One line of logs/jev-decisions.jsonl: what Jev was asked on one request and what came of it.

export type JevOutcome = 'played' | 'unsure' | 'failed' | 'cancelled';

export type JevDecisionLog = {
  key: string;
  options: number;
  choice: string;
  confidence: number;
  probability: number;
  passed: boolean;
  localChoice: string | null;
  matchesLocal: boolean | null;
  mistake: string | null;
};

export type JevLogEntry = {
  id: string;
  at: string;
  durationMs: number;
  playerId: string;
  step: BotView['turnStep'];
  minConfidence: number;
  outcome: JevOutcome;
  questions: JevDecisionLog[];
  error: string | null;
  model: string | null;
  inputTokens: number | null;
};

export type JevLogMeta = { id: string; at: string; durationMs: number };

// The chosen label in words: a card, a pile or an opponent.
function choiceText(view: BotView, key: string, label: string): string {
  if (key === 'draw') {
    const top = view.topDiscard;
    if (label === 'deck') {
      return 'draw pile';
    }
    return label === 'discard' && top !== null ? `discard pile (${cardName(top)})` : label;
  }
  if (key === 'skipTarget') {
    return view.opponents.find((o) => o.id === label)?.name ?? label;
  }
  const card = view.hand.find((c) => c.id === label);
  return card === undefined ? label : cardName(card);
}

// A Skip target counts only when Jev's discard is a Skip, or when a lone Skip needs no discard answer.
function isSkipUsed(
  view: BotView,
  questions: JevQuestions,
  discardChoice: string | undefined
): boolean {
  return (
    !('discard' in questions) ||
    view.hand.some((card) => card.kind === 'skip' && card.id === discardChoice)
  );
}

/**
 * Each question Jev answered: its choice in words, whether it cleared the bar, what the local
 * bot would have picked, and why the choice was a clear mistake, if it was one. A pick that
 * isn't judged (no valid answer, or a Skip target for a Skip Jev didn't throw) has
 * `matchesLocal: null`.
 */
export function decisionsOf(
  view: BotView,
  questions: JevQuestions,
  answers: Readonly<Record<string, ChoiceResponse | undefined>>
): JevDecisionLog[] {
  const skipUsed = isSkipUsed(view, questions, answers.discard?.choice);
  return Object.entries(questions).map(([key, question]) => {
    const labels = Object.keys(question.criteria);
    const answer = answers[key];
    const choice = answer?.choice ?? '';
    const isJudged =
      answer !== undefined && labels.includes(choice) && (key !== 'skipTarget' || skipUsed);
    const local = localLabel(view, key);
    return {
      key,
      options: labels.length,
      choice: answer === undefined ? 'no answer' : choiceText(view, key, choice),
      confidence: answer?.confidence ?? 0,
      probability: answer?.probabilities[choice] ?? 0,
      passed: confident(answer, labels) !== null,
      localChoice: local === null ? null : choiceText(view, key, local),
      matchesLocal: isJudged ? choice === local : null,
      mistake: isJudged ? mistakeOf(view, key, choice) : null,
    };
  });
}

type Answered = {
  questions: JevDecisionLog[];
  isPlayed: boolean;
  model: string;
  inputTokens: number | null;
};

/** The log line for a request that reached Jev: answered, failed, or cancelled by the browser. */
export function toLogEntry(
  meta: JevLogMeta,
  view: BotView,
  result: { answered: Answered } | { error: unknown; isAborted: boolean }
): JevLogEntry {
  const base = {
    ...meta,
    playerId: view.playerId,
    step: view.turnStep,
    minConfidence: JEV_MIN_CONFIDENCE,
  };
  if ('answered' in result) {
    const { questions, isPlayed, model, inputTokens } = result.answered;
    return {
      ...base,
      outcome: isPlayed ? 'played' : 'unsure',
      questions,
      error: null,
      model,
      inputTokens,
    };
  }
  const message = result.error instanceof Error ? result.error.message : String(result.error);
  return {
    ...base,
    outcome: result.isAborted ? 'cancelled' : 'failed',
    questions: [],
    error: result.isAborted ? null : message,
    model: null,
    inputTokens: null,
  };
}
