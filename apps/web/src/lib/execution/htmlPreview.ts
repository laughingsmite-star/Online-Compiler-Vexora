import type { ExecutionFileInput } from '@vexora/shared';

/**
 * Composes an HTML document for a sandboxed <iframe sandbox="allow-scripts">
 * (no allow-same-origin) by inlining workspace CSS files cleanly.
 */
export function buildSandboxedHtmlPreview(
  files: ExecutionFileInput[],
  entryFilePath: string
): string {
  const entry = files.find((f) => f.path === entryFilePath);
  const htmlFiles = files.filter((f) => f.path.toLowerCase().endsWith('.html'));
  const cssFiles = files.filter((f) => f.path.toLowerCase().endsWith('.css'));

  let html =
    entry && entry.path.toLowerCase().endsWith('.html')
      ? entry.content
      : (htmlFiles[0]?.content ??
        `<!doctype html><html><head><meta charset="utf-8"><title>CSS Preview</title></head><body><main class="card"><h1>CSS Preview</h1><p>Add an index.html file to customize markup.</p></main></body></html>`);

  const combinedCss = cssFiles.map((f) => `/* ${f.path} */\n${f.content}`).join('\n\n');
  if (combinedCss) {
    const styleTag = `<style>\n${combinedCss}\n</style>`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${styleTag}\n</head>`);
    } else {
      html = `${styleTag}\n${html}`;
    }
  }

  return html;
}
