import { TypeSafeClient, type Fetch } from '@typesafe-ai/sdk';

import type { BotMove, BotView } from '@features/game-engine';

import { JEV_TIMEOUT_MS } from './constants';
import { decisionsOf, toLogEntry, type JevLogEntry, type JevLogMeta } from './jevLog';
import { jevMove, jevRequest } from './jevQuestions';
import { parseRoundReport, type RoundLogEntry } from './roundLog';

// Runs only in the vp dev server (Node), never in the browser: it holds the real API key.

export type JevReply = { move: BotMove | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// A shape check of the top level only. Malformed cards or phases can still throw while the
// questions are built; the dev server catches that and the browser plays locally.
function isBotView(value: unknown): value is BotView {
  return (
    isRecord(value) &&
    typeof value.playerId === 'string' &&
    typeof value.phase === 'number' &&
    typeof value.hasLaidDown === 'boolean' &&
    (value.turnStep === 'draw' || value.turnStep === 'play') &&
    typeof value.canDrawDeck === 'boolean' &&
    Array.isArray(value.hand) &&
    Array.isArray(value.table) &&
    Array.isArray(value.opponents)
  );
}

export function createJevClient(apiKey: string, fetchImpl?: Fetch): TypeSafeClient {
  return new TypeSafeClient({
    apiKey,
    // The browser gives up after JEV_TIMEOUT_MS, so a retry would only waste a call.
    timeout: JEV_TIMEOUT_MS,
    retry: { maxRetries: 0 },
    logLevel: 'off',
    fetch: fetchImpl,
  });
}

/** What the dev server sends back, and the log line to append (none when Jev wasn't asked). */
export type JevResponse = { status: 200 | 502; reply: JevReply; log: JevLogEntry | null };

/**
 * Asks Jev about a bot's view and answers with a move, or `null` when the local bot should
 * decide. A failed call doesn't throw: it becomes a 502 and a `failed` or `cancelled` log line.
 * A view too malformed to build questions from still throws, unlogged; the dev server answers 502.
 */
export async function answerJev(
  client: TypeSafeClient,
  body: unknown,
  signal?: AbortSignal,
  meta: () => JevLogMeta = defaultMeta()
): Promise<JevResponse> {
  const view = isRecord(body) ? body.view : undefined;
  const request = isBotView(view) ? jevRequest(view) : null;
  if (!isBotView(view) || request === null) {
    return { status: 200, reply: { move: null }, log: null };
  }
  // Only the call itself counts as a Jev failure; what we do with its answer isn't.
  const result = await client.systemOne(request, { signal }).then(
    (value) => ({ ok: true, value }) as const,
    (error: unknown) => ({ ok: false, error }) as const
  );
  if (!result.ok) {
    const isAborted = signal?.aborted ?? false;
    return {
      status: 502,
      reply: { move: null },
      log: toLogEntry(meta(), view, { error: result.error, isAborted }),
    };
  }
  const { answers, model, usage } = result.value;
  const move = jevMove(view, answers);
  const questions = decisionsOf(view, request.questions, answers);
  const answered = { questions, isPlayed: move !== null, model, inputTokens: usage.input_tokens };
  return { status: 200, reply: { move }, log: toLogEntry(meta(), view, { answered }) };
}

// The log line's id, time and duration, measured from when the request started.
function defaultMeta(): () => JevLogMeta {
  const started = Date.now();
  return () => ({
    id: crypto.randomUUID(),
    at: new Date(started).toISOString(),
    durationMs: Date.now() - started,
  });
}

/** The log line for a round report the browser posted, or null when it isn't one. */
export function handleRoundReport(
  body: unknown,
  meta: () => Omit<JevLogMeta, 'durationMs'> = () => ({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
  })
): RoundLogEntry | null {
  const report = parseRoundReport(body);
  return report === null ? null : { ...meta(), ...report };
}

let cached: { apiKey: string; client: TypeSafeClient } | null = null;

/** The dev server's entry point: one client per key, reused across requests. */
export function handleJevRequest(
  apiKey: string,
  body: unknown,
  signal: AbortSignal
): Promise<JevResponse> {
  if (cached?.apiKey !== apiKey) {
    cached = { apiKey, client: createJevClient(apiKey) };
  }
  return answerJev(cached.client, body, signal);
}
