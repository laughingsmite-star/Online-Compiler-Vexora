import { describe, expect, it } from 'vitest';
import { createApiApp } from '../src/index.js';

describe('Cloudflare Worker API Gateway', () => {
  it('reports sandbox unconfigured cleanly on /api/health', async () => {
    const app = createApiApp();
    const res = await app.request('/api/health', {}, {});
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; sandbox: { online: boolean; mode: string } };
    expect(json.ok).toBe(true);
    expect(json.sandbox.online).toBe(false);
    expect(json.sandbox.mode).toBe('unconfigured');
  });

  it('returns 503 unavailable when native execution is requested without SANDBOX_URL', async () => {
    const app = createApiApp();
    const res = await app.request(
      '/api/execute',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          executionId: 'exec-1',
          language: 'c',
          entryFile: 'main.c',
          files: [{ path: 'main.c', content: 'int main(){return 0;}' }],
          stdin: '',
          mode: 'run',
        }),
      },
      {}
    );
    expect(res.status).toBe(503);
    const json = (await res.json()) as { status: string };
    expect(json.status).toBe('unavailable');
  });

  it('rejects invalid execution payloads with 400', async () => {
    const app = createApiApp();
    const res = await app.request(
      '/api/execute',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'c', files: [] }),
      },
      {}
    );
    expect(res.status).toBe(400);
  });
});
