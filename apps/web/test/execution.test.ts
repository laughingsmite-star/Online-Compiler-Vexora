import { describe, expect, it } from 'vitest';
import { buildSandboxedHtmlPreview } from '../src/lib/execution/htmlPreview';

describe('HTML/CSS Sandboxed Preview Builder', () => {
  it('inlines workspace CSS into active HTML file', () => {
    const doc = buildSandboxedHtmlPreview(
      [
        {
          path: 'index.html',
          content: '<html><head><title>Test</title></head><body><h1>Hi</h1></body></html>',
        },
        {
          path: 'styles.css',
          content: 'h1 { color: cyan; }',
        },
      ],
      'index.html'
    );
    expect(doc).toContain('<style>');
    expect(doc).toContain('h1 { color: cyan; }');
    expect(doc).toContain('<h1>Hi</h1>');
  });

  it('synthesizes wrapper HTML when previewing a standalone CSS file', () => {
    const doc = buildSandboxedHtmlPreview(
      [{ path: 'theme.css', content: '.card { border: 1px solid #8b5cf6; }' }],
      'theme.css'
    );
    expect(doc).toContain('CSS Preview');
    expect(doc).toContain('.card { border: 1px solid #8b5cf6; }');
  });
});
