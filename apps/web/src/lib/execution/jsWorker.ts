import ts from 'typescript';
import type { ExecutionRequest, ExecutionResult } from '@vexora/shared';

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

self.onmessage = (event: MessageEvent<ExecutionRequest>) => {
  const req = event.data;
  const start = performance.now();
  const entry = req.files.find((f) => f.path === req.entryFile);

  if (!entry) {
    const missing: ExecutionResult = {
      executionId: req.executionId,
      language: req.language,
      status: 'runtime_error',
      stdout: '',
      stderr: `Entry file "${req.entryFile}" not found.`,
      exitCode: 1,
      durationMs: 0,
      truncatedOutput: false,
    };
    self.postMessage(missing);
    return;
  }

  let jsCode = entry.content;
  if (req.language === 'typescript') {
    const transpiled = ts.transpileModule(entry.content, {
      fileName: entry.path,
      reportDiagnostics: true,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.None,
        strict: true,
      },
    });
    const errors = (transpiled.diagnostics ?? []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error
    );
    if (errors.length > 0) {
      const msg = errors
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
        .join('\n');
      const compileErr: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'compile_error',
        stdout: '',
        stderr: msg,
        compileOutput: msg,
        exitCode: 1,
        durationMs: Math.round(performance.now() - start),
        truncatedOutput: false,
      };
      self.postMessage(compileErr);
      return;
    }
    jsCode = transpiled.outputText;
  }

  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];
  const maxBytes = req.limits?.maxOutputBytes ?? 65536;
  let totalBytes = 0;
  let truncated = false;

  const pushLine = (target: string[], line: string) => {
    if (totalBytes >= maxBytes) {
      truncated = true;
      return;
    }
    const remaining = maxBytes - totalBytes;
    const clipped = line.length > remaining ? line.slice(0, remaining) : line;
    if (clipped.length < line.length) truncated = true;
    totalBytes += clipped.length;
    target.push(clipped);
  };

  const sandboxConsole = {
    log: (...args: unknown[]) => pushLine(stdoutLines, args.map(formatArg).join(' ')),
    info: (...args: unknown[]) => pushLine(stdoutLines, args.map(formatArg).join(' ')),
    warn: (...args: unknown[]) => pushLine(stderrLines, args.map(formatArg).join(' ')),
    error: (...args: unknown[]) => pushLine(stderrLines, args.map(formatArg).join(' ')),
  };

  const stdinLines = req.stdin.replace(/\r\n/g, '\n').split('\n');
  let stdinCursor = 0;
  const readline = () => {
    if (stdinCursor >= stdinLines.length) return '';
    const line = stdinLines[stdinCursor] ?? '';
    stdinCursor += 1;
    return line;
  };

  try {
    // Shadow network/worker globals so user scripts cannot exfiltrate data
    const fn = new Function(
      'console',
      'readline',
      'input',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'importScripts',
      `"use strict";\n${jsCode}`
    );

    fn(
      sandboxConsole,
      readline,
      readline,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );

    const okResult: ExecutionResult = {
      executionId: req.executionId,
      language: req.language,
      status: 'ok',
      stdout: stdoutLines.join('\n'),
      stderr: stderrLines.join('\n'),
      exitCode: 0,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: truncated,
    };
    self.postMessage(okResult);
  } catch (err) {
    const errText = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    const errResult: ExecutionResult = {
      executionId: req.executionId,
      language: req.language,
      status: 'runtime_error',
      stdout: stdoutLines.join('\n'),
      stderr: stderrLines.length > 0 ? `${stderrLines.join('\n')}\n${errText}` : errText,
      exitCode: 1,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: truncated,
    };
    self.postMessage(errResult);
  }
};
