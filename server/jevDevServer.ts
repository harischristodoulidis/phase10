import { appendFile, mkdir } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { loadEnv, type Plugin, type ViteDevServer } from 'vite-plus';

// Lets bots ask Jev during `vp dev`. The API key is read from .env.local on the server and
// never sent to the browser; the browser posts a bot's view to /api/jev and gets a move back.

const ROUTE = '/api/jev';
const SERVER_MODULE = '/src/features/game/jev/jevServer.ts';
const MAX_BODY_BYTES = 64 * 1024;

const LOG_FILE = 'logs/jev-decisions.jsonl';

type HandleJev = (apiKey: string, body: unknown, signal: AbortSignal) => Promise<unknown>;
type UntypedJevResponse = { status: number; reply: unknown; log: unknown };
type Body = { ok: true; value: unknown } | { ok: false; status: 400 | 413 };

// ssrLoadModule returns untyped exports; handleJevRequest is exported with this signature.
function isHandleJev(value: unknown): value is HandleJev {
  return typeof value === 'function';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isJevResponse(value: unknown): value is UntypedJevResponse {
  return isRecord(value) && typeof value.status === 'number' && 'reply' in value && 'log' in value;
}

// One JSON line per request that reached Jev; read later to update the Jev stats artifact.
async function appendLog(root: string, entry: Record<string, unknown>): Promise<void> {
  const file = resolve(root, LOG_FILE);
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify(entry)}\n`, 'utf8');
}

function readJson(req: IncomingMessage): Promise<Body> {
  return new Promise((done, fail) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) {
        done({ ok: false, status: 413 });
        return;
      }
      try {
        done({ ok: true, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) });
      } catch {
        done({ ok: false, status: 400 });
      }
    });
    req.on('error', fail);
  });
}

// Only this app's own page may spend the key: no other site in the browser, nothing cross-origin.
function isFromThisApp(req: IncomingMessage): boolean {
  const site = req.headers['sec-fetch-site'];
  const { origin, host } = req.headers;
  const isSameSite = site === undefined || site === 'same-origin';
  const isSameOrigin =
    origin === undefined || origin === `http://${host}` || origin === `https://${host}`;
  return isSameSite && isSameOrigin;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function handler(server: ViteDevServer, apiKey: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST') {
      send(res, 405, { error: 'Use POST' });
      return;
    }
    if (!isFromThisApp(req)) {
      send(res, 403, { error: 'Only the app itself may call this route' });
      return;
    }
    if (!(req.headers['content-type'] ?? '').startsWith('application/json')) {
      send(res, 415, { error: 'Send JSON' });
      return;
    }
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const body = await readJson(req);
      if (!body.ok) {
        send(res, body.status, { move: null });
        return;
      }
      const { handleJevRequest } = await server.ssrLoadModule(SERVER_MODULE);
      if (!isHandleJev(handleJevRequest)) {
        throw new Error(`${SERVER_MODULE} doesn't export handleJevRequest`);
      }
      const response = await handleJevRequest(apiKey, body.value, abort.signal);
      if (!isJevResponse(response)) {
        throw new Error(`${SERVER_MODULE} answered in an unexpected shape`);
      }
      send(res, response.status, response.reply);
      if (isRecord(response.log)) {
        if (typeof response.log.error === 'string') {
          server.config.logger.warn(`[jev] ${response.log.error}`);
        }
        await appendLog(server.config.root, response.log).catch((error: unknown) => {
          server.config.logger.warn(`[jev] couldn't write ${LOG_FILE}: ${String(error)}`);
        });
      }
    } catch (error) {
      server.config.logger.warn(`[jev] ${error instanceof Error ? error.message : String(error)}`);
      send(res, 502, { move: null });
    }
  };
}

export function jevDevServer(): Plugin {
  let apiKey = '';
  return {
    name: 'phase10-jev-dev-server',
    apply: (_, { command, mode }) => command === 'serve' && mode !== 'test',
    config(config, { mode }) {
      const root = resolve(config.root ?? process.cwd());
      const envDir = typeof config.envDir === 'string' ? resolve(root, config.envDir) : root;
      apiKey = loadEnv(mode, envDir, 'TYPESAFE_').TYPESAFE_API_KEY ?? '';
      return apiKey === ''
        ? {}
        : {
            define: { 'import.meta.env.VITE_JEV_ENABLED': '"true"' },
            server: { watch: { ignored: ['**/logs/**'] } },
          };
    },
    configureServer(server) {
      if (apiKey !== '') {
        const handle = handler(server, apiKey);
        server.middlewares.use(ROUTE, (req, res) => void handle(req, res));
      }
    },
  };
}
