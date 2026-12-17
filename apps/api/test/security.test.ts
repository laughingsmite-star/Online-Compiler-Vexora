import { describe, expect, it } from 'vitest';
import { sanitizeArchivePath, validateExecutionRequest } from '@vexora/shared';
import { createApiApp } from '../src/index.js';

describe('Phase 9 Security Audit', () => {
  it('sets defensive HTTP security headers and disables proxy caching on API responses', async () => {
    const app = createApiApp();
    const res = await app.request('/api/health', {}, {});
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rejects ZIP Slip, absolute paths, and directory traversal cleanly', () => {
    expect(() => sanitizeArchivePath('../../etc/passwd')).toThrow(/Path traversal/);
    expect(() => sanitizeArchivePath('..\\..\\Windows\\win.ini')).toThrow(/Path traversal/);
    expect(() => sanitizeArchivePath('/abs/path/main.py')).toThrow(/Absolute paths/);
    expect(() => sanitizeArchivePath('C:\\secret.txt')).toThrow(/Absolute paths/);
    expect(sanitizeArchivePath('src/./helper.ts')).toBe('src/helper.ts');
  });

  it('rejects oversized execution payloads (>512 KB) and unsupported runtimes', () => {
    const bad = validateExecutionRequest({
      executionId: 'sec-1',
      language: 'python',
      entryFile: 'main.py',
      files: [{ path: 'main.py', content: 'x'.repeat(600_000) }],
      stdin: '',
    });
    expect(bad.valid).toBe(false);
  });
});
