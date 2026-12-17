import { createHmac, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { validateExecutionRequest, type ExecutionRequest } from '@vexora/shared';
import {
  detectNativeCompilers,
  executeJudgeBatch,
  executeNativeJob,
  type JudgeBatchRequest,
} from './runner.js';

const PORT = Number(process.env.PORT ?? 4001);
const HMAC_SECRET = process.env.SANDBOX_HMAC_SECRET ?? '';
const MAX_BODY_BYTES = 700 * 1024;
const availableCompilers = detectNativeCompilers();

function verifyHmac(rawBody: string, signatureHeader: string | undefined): boolean {
  if (!HMAC_SECRET) return true;
  if (!signatureHeader) return false;
  const expected = createHmac('sha256', HMAC_SECRET).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signatureHeader, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(json);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, {
      online: availableCompilers.length > 0,
      languages: availableCompilers,
      mode: 'local',
      message:
        availableCompilers.length > 0
          ? `Native compilers ready: ${availableCompilers.join(', ')}`
          : 'No native compilers detected on host.',
      checkedAt: Date.now(),
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/execute') {
    const chunks: Buffer[] = [];
    let size = 0;

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Payload too large' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', async () => {
      try {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const sig = req.headers['x-vexora-signature'];
        if (!verifyHmac(rawBody, Array.isArray(sig) ? sig[0] : sig)) {
          sendJson(res, 401, { error: 'Invalid sandbox signature' });
          return;
        }

        const parsed = JSON.parse(rawBody) as unknown;
        const validation = validateExecutionRequest(parsed);
        if (!validation.valid) {
          sendJson(res, 400, { error: 'Invalid execution request', details: validation.errors });
          return;
        }

        const result = await executeNativeJob(parsed as ExecutionRequest);
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 500, {
          error: err instanceof Error ? err.message : 'Sandbox internal error',
        });
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/judge') {
    const chunks: Buffer[] = [];
    let size = 0;

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Payload too large' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', async () => {
      try {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const sig = req.headers['x-vexora-signature'];
        if (!verifyHmac(rawBody, Array.isArray(sig) ? sig[0] : sig)) {
          sendJson(res, 401, { error: 'Invalid sandbox signature' });
          return;
        }
        const parsed = JSON.parse(rawBody) as JudgeBatchRequest;
        const result = await executeJudgeBatch(parsed);
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 500, {
          error: err instanceof Error ? err.message : 'Judge error',
        });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[vexora-sandbox] Listening on http://127.0.0.1:${PORT} (compilers: ${availableCompilers.join(', ') || 'none'})`
  );
});
