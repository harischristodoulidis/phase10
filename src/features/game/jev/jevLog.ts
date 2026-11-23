import type { ChoiceResponse } from '@typesafe-ai/sdk';

import type { BotView } from '@features/game-engine';

import { cardName } from '../cardView';
import { confident, type JevQuestions } from './jevQuestions';

// One line of logs/jev-decisions.jsonl: what Jev was asked on one request and what came of it.

export type JevOutcome = 'played' | 'unsure' | 'failed' | 'cancelled';

export type JevDecisionLog = {
  key: string;
  options: number;
  choice: string;
  confidence: number;
  probability: number;
  passed: boolean;
};

export type JevLogEntry = {
  id: string;
  at: string;
  durationMs: number;
  playerId: string;
  step: BotView['turnStep'];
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

/** Each question Jev answered, with its choice in words and whether it cleared the bar. */
export function decisionsOf(
  view: BotView,
  questions: JevQuestions,
  answers: Readonly<Record<string, ChoiceResponse | undefined>>
): JevDecisionLog[] {
  return Object.entries(questions).map(([key, question]) => {
    const labels = Object.keys(question.criteria);
    const answer = answers[key];
    const choice = answer?.choice ?? '';
    return {
      key,
      options: labels.length,
      choice: answer === undefined ? 'no answer' : choiceText(view, key, choice),
      confidence: answer?.confidence ?? 0,
      probability: answer?.probabilities[choice] ?? 0,
      passed: confident(answer, labels) !== null,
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
  const base = { ...meta, playerId: view.playerId, step: view.turnStep };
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
