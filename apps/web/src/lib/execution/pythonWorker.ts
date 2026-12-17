import type { ExecutionRequest, ExecutionResult } from '@vexora/shared';

interface PyodideLike {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (key: string, value: unknown) => void;
  };
}

let pyodidePromise: Promise<PyodideLike> | null = null;

async function getPyodide(): Promise<PyodideLike> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const cdnUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.mjs';
      const mod = (await import(/* @vite-ignore */ cdnUrl)) as {
        loadPyodide: (opts: { indexURL: string }) => Promise<PyodideLike>;
      };
      return mod.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
      });
    })();
  }
  return pyodidePromise;
}

self.onmessage = async (event: MessageEvent<ExecutionRequest>) => {
  const req = event.data;
  const start = performance.now();
  const entry = req.files.find((f) => f.path === req.entryFile);

  if (!entry) {
    const missing: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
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

  try {
    const pyodide = await getPyodide();
    pyodide.globals.set('__vx_code', entry.content);
    pyodide.globals.set('__vx_stdin', req.stdin);
    pyodide.globals.set('__vx_filename', entry.path);

    const runnerScript = `
import io, sys, traceback

_vx_out = io.StringIO()
_vx_err = io.StringIO()
_old_in, _old_out, _old_err = sys.stdin, sys.stdout, sys.stderr
sys.stdin = io.StringIO(__vx_stdin)
sys.stdout = _vx_out
sys.stderr = _vx_err

_vx_exit = 0
try:
    _ns = {"__name__": "__main__", "__file__": __vx_filename}
    exec(compile(__vx_code, __vx_filename, "exec"), _ns, _ns)
except SystemExit as e:
    _vx_exit = e.code if isinstance(e.code, int) else 0
except BaseException:
    _vx_exit = 1
    traceback.print_exc(file=_vx_err)
finally:
    sys.stdin, sys.stdout, sys.stderr = _old_in, _old_out, _old_err

(_vx_out.getvalue(), _vx_err.getvalue(), _vx_exit)
`;

    const rawTuple = (await pyodide.runPythonAsync(runnerScript)) as {
      toJs?: () => [string, string, number];
    };
    const [stdout, stderr, exitCode] = rawTuple.toJs ? rawTuple.toJs() : ['', '', 0];

    const maxBytes = req.limits?.maxOutputBytes ?? 65536;
    const truncated = stdout.length > maxBytes || stderr.length > maxBytes;
    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
      status: exitCode === 0 ? 'ok' : 'runtime_error',
      stdout: stdout.slice(0, maxBytes),
      stderr: stderr.slice(0, maxBytes),
      exitCode,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: truncated,
    };
    self.postMessage(result);
  } catch (err) {
    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
      status: 'runtime_error',
      stdout: '',
      stderr:
        err instanceof Error
          ? `Python runtime failed to load or execute: ${err.message}`
          : 'Python runtime error',
      exitCode: 1,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: false,
    };
    self.postMessage(result);
  }
};
