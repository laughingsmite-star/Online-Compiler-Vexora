import { describe, expect, it } from 'vitest';
import { createApiApp } from '../src/index.js';
import { invokeAiProvider } from '../src/aiProvider.js';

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

  it('reports unconfigured AI honestly when no server key or BYOK header is present', async () => {
    const app = createApiApp();
    const statusRes = await app.request('/api/ai/status', {}, {});
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as { serverConfigured: boolean; supportsByok: boolean };
    expect(statusJson.serverConfigured).toBe(false);
    expect(statusJson.supportsByok).toBe(true);

    const res = await app.request(
      '/api/ai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'explain_program',
          language: 'python',
          fileName: 'main.py',
          code: 'print(1)',
        }),
      },
      {}
    );
    expect(res.status).toBe(503);
    const json = (await res.json()) as { available: boolean };
    expect(json.available).toBe(false);
  });

  it('calls Gemini v1 interactions adapter cleanly with store=false and x-goog-api-key', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    const mockFetch: typeof fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify({ output_text: 'Binary search halves the array.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const out = await invokeAiProvider({
      request: {
        action: 'explain_program',
        language: 'python',
        fileName: 'main.py',
        code: 'print(1)',
      },
      provider: 'gemini',
      apiKey: 'test-key-123',
      fetchImpl: mockFetch,
    });

    expect(out.available).toBe(true);
    expect(out.text).toContain('Binary search');
    expect(capturedUrl).toBe('https://generativelanguage.googleapis.com/v1/interactions');
    expect(capturedHeaders['x-goog-api-key']).toBe('test-key-123');
    expect(capturedBody.model).toBe('gemini-4-hydrogen');
    expect(capturedBody.store).toBe(false);
  });

  it('rejects unauthenticated or unconfigured contribution writes', async () => {
    const app = createApiApp();
    const res503 = await app.request(
      '/api/contributions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'submission', sourceRef: 'p1' }),
      },
      {}
    );
    expect(res503.status).toBe(503);

    const res401 = await app.request(
      '/api/contributions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'submission', sourceRef: 'p1' }),
      },
      { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srv' }
    );
    expect(res401.status).toBe(401);
  });
});
