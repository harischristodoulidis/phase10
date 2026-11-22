import { TypeSafeClient, type Fetch } from '@typesafe-ai/sdk';

import type { BotMove, BotView } from '@features/game-engine';

import { JEV_TIMEOUT_MS } from './constants';
import { jevMove, jevRequest } from './jevQuestions';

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

/** Asks Jev about a bot's view and answers with a move, or `null` when the local bot should decide. */
export async function answerJev(
  client: TypeSafeClient,
  body: unknown,
  signal?: AbortSignal
): Promise<JevReply> {
  const view = isRecord(body) ? body.view : undefined;
  if (!isBotView(view)) {
    return { move: null };
  }
  const request = jevRequest(view);
  if (request === null) {
    return { move: null };
  }
  const { answers } = await client.systemOne(request, { signal });
  return { move: jevMove(view, answers) };
}

let cached: { apiKey: string; client: TypeSafeClient } | null = null;

/** The dev server's entry point: one client per key, reused across requests. */
export function handleJevRequest(
  apiKey: string,
  body: unknown,
  signal: AbortSignal
): Promise<JevReply> {
  if (cached?.apiKey !== apiKey) {
    cached = { apiKey, client: createJevClient(apiKey) };
  }
  return answerJev(cached.client, body, signal);
}
