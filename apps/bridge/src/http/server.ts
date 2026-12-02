import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { z } from 'zod';
import type { Bridge } from '../bridge.ts';
import { KeysBody, SampleBody } from './contracts.ts';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');

/** The only files served: the dashboard. Nothing else on disk is reachable. */
const STATIC_FILES: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/ble-parse.js': { file: 'ble-parse.js', type: 'text/javascript; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
};

const MAX_BODY_BYTES = 4096;

export interface DashboardServerOptions {
  bridge: Bridge;
  /** Accept Bluetooth samples posted by the page (only when the source is the browser). */
  acceptSamples: boolean;
  onSampleDevice?: (device: string | undefined) => void;
}

/** The dashboard and its small JSON API, on localhost only. */
export function createDashboardServer(options: DashboardServerOptions): http.Server {
  const { bridge } = options;
  return http.createServer((req, res) => {
    handle(req, res).catch((err: unknown) => {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'erro interno' });
    });
  });

  async function handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const route = `${req.method} ${url.pathname}`;

    const asset = req.method === 'GET' ? STATIC_FILES[url.pathname] : undefined;
    if (asset) {
      const { file, type } = asset;
      const body = await readFile(path.join(PUBLIC_DIR, file));
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
      return;
    }

    if (req.method === 'POST' && !isSameOriginJson(req)) {
      sendJson(res, 403, { error: 'só o painel local pode enviar comandos' });
      return;
    }

    switch (route) {
      case 'GET /api/state':
        sendJson(res, 200, bridge.state());
        return;
      case 'POST /api/sample': {
        if (!options.acceptSamples) {
          sendJson(res, 409, { error: 'A ponte está lendo outra fonte (veja --source).' });
          return;
        }
        const body = await readJson(req, SampleBody);
        if (!body.ok) return sendJson(res, 400, { error: body.error });
        bridge.ingest(body.value.rpm, body.value.powerW);
        options.onSampleDevice?.(body.value.device);
        sendJson(res, 200, bridge.state());
        return;
      }
      case 'POST /api/keys': {
        const body = await readJson(req, KeysBody);
        if (!body.ok) return sendJson(res, 400, { error: body.error });
        bridge.setKeysArmed(body.value.armed);
        sendJson(res, 200, bridge.state());
        return;
      }
      case 'POST /api/reset':
        bridge.resetRide();
        sendJson(res, 200, bridge.state());
        return;
      default:
        sendJson(res, 404, { error: 'não encontrado' });
    }
  }
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

async function readJson<S extends z.ZodType>(
  req: http.IncomingMessage,
  schema: S,
): Promise<Parsed<z.output<S>>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > MAX_BODY_BYTES) return { ok: false, error: 'corpo grande demais' };
    chunks.push(buf);
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return { ok: false, error: 'JSON inválido' };
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join('; ') };
  return { ok: true, value: parsed.data };
}

/**
 * Any web page the rider has open can send requests to localhost. A JSON
 * content type forces a CORS preflight (which this server never approves),
 * and a foreign Origin is refused outright.
 */
function isSameOriginJson(req: http.IncomingMessage): boolean {
  const type = req.headers['content-type'] ?? '';
  if (!type.toLowerCase().startsWith('application/json')) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try {
    const { hostname } = new URL(origin);
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
