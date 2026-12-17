import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  validateExecutionRequest,
  type ExecutionRequest,
  type ExecutionResult,
  type SandboxHealthStatus,
} from '@vexora/shared';

export interface Env {
  ALLOWED_ORIGIN?: string;
  SANDBOX_URL?: string;
  SANDBOX_HMAC_SECRET?: string;
}

const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function signPayload(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function createApiApp() {
  const app = new Hono<{ Bindings: Env }>();

  app.use('/api/*', async (c, next) => {
    const origin = c.env?.ALLOWED_ORIGIN || '*';
    const mw = cors({
      origin,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
    });
    return mw(c, next);
  });

  app.get('/api/health', async (c) => {
    const sandboxUrl = c.env?.SANDBOX_URL?.replace(/\/$/, '');
    if (!sandboxUrl) {
      const status: SandboxHealthStatus = {
        online: false,
        languages: [],
        mode: 'unconfigured',
        message: 'Native sandbox URL is not configured; browser WASM runtimes remain available.',
        checkedAt: Date.now(),
      };
      return c.json({ ok: true, api: 'vexora-worker', sandbox: status });
    }

    try {
      const res = await fetch(`${sandboxUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) {
        throw new Error(`Sandbox health HTTP ${res.status}`);
      }
      const sandbox = (await res.json()) as SandboxHealthStatus;
      return c.json({ ok: true, api: 'vexora-worker', sandbox });
    } catch (err) {
      const status: SandboxHealthStatus = {
        online: false,
        languages: [],
        mode: 'remote',
        message: err instanceof Error ? err.message : 'Sandbox unreachable',
        checkedAt: Date.now(),
      };
      return c.json({ ok: true, api: 'vexora-worker', sandbox: status });
    }
  });

  app.post('/api/execute', async (c) => {
    const clientIp = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
    if (!checkRateLimit(clientIp)) {
      return c.json({ error: 'Rate limit exceeded. Please wait before submitting again.' }, 429);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const validation = validateExecutionRequest(body);
    if (!validation.valid) {
      return c.json({ error: 'Invalid execution payload', details: validation.errors }, 400);
    }

    const req = body as ExecutionRequest;
    if (req.language !== 'c' && req.language !== 'cpp' && req.language !== 'java') {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: `Language "${req.language}" is not routed to the native sandbox.`,
      };
      return c.json(unavailable, 400);
    }

    const sandboxUrl = c.env?.SANDBOX_URL?.replace(/\/$/, '');
    if (!sandboxUrl) {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Native execution sandbox is not configured on this API deployment.',
      };
      return c.json(unavailable, 503);
    }

    const rawBody = JSON.stringify(req);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (c.env?.SANDBOX_HMAC_SECRET) {
      headers['x-vexora-signature'] = await signPayload(c.env.SANDBOX_HMAC_SECRET, rawBody);
    }

    try {
      const res = await fetch(`${sandboxUrl}/execute`, {
        method: 'POST',
        headers,
        body: rawBody,
        signal: AbortSignal.timeout(15_000),
      });
      const result = (await res.json()) as ExecutionResult;
      return c.json(result, res.ok ? 200 : 502);
    } catch (err) {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Native sandbox unreachable',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Native execution sandbox could not be reached.',
      };
      return c.json(unavailable, 503);
    }
  });

  return app;
}

const app = createApiApp();
export default app;
