/** Set by the vp dev server when TYPESAFE_API_KEY is in .env.local; production builds play locally. */
export const isJevAvailable: boolean = import.meta.env.VITE_JEV_ENABLED === 'true';

/** The dev-server route that asks Jev; the API key stays on the server. */
export const JEV_ENDPOINT = '/api/jev';

/** The dev-server route that logs how each player did when a round ends. */
export const JEV_ROUNDS_ENDPOINT = '/api/jev-rounds';

/**
 * Jev's confidence in its pick must reach this, or the local bot decides instead. Confidence runs
 * from 0 (an even split, a pure guess) to 1 (certain), whatever the number of options.
 */
export const JEV_MIN_CONFIDENCE = 0.3;

export const JEV_TIMEOUT_MS = 8000;
