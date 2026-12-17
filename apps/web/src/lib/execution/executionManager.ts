import {
  DEFAULT_EXECUTION_LIMITS,
  type ExecutionRequest,
  type ExecutionResult,
  type SandboxHealthStatus,
} from '@vexora/shared';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function runInTimeoutWorker(
  createWorker: () => Worker,
  request: ExecutionRequest
): Promise<ExecutionResult> {
  const timeoutMs = request.limits?.timeoutMs ?? DEFAULT_EXECUTION_LIMITS.timeoutMs;

  return new Promise((resolve) => {
    if (typeof Worker === 'undefined') {
      resolve({
        executionId: request.executionId,
        language: request.language,
        status: 'unavailable',
        stdout: '',
        stderr: 'Web Workers are not supported in this environment.',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Web Workers are not supported in this environment.',
      });
      return;
    }

    const start = performance.now();
    let worker: Worker;
    try {
      worker = createWorker();
    } catch (err) {
      resolve({
        executionId: request.executionId,
        language: request.language,
        status: 'unavailable',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Failed to create Web Worker.',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Failed to create execution worker.',
      });
      return;
    }
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      resolve({
        executionId: request.executionId,
        language: request.language,
        status: 'tle',
        stdout: '',
        stderr: `Execution timed out after ${timeoutMs} ms and worker was terminated.`,
        exitCode: null,
        durationMs: Math.round(performance.now() - start),
        truncatedOutput: false,
      });
    }, timeoutMs);

    worker.onmessage = (e: MessageEvent<ExecutionResult>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      resolve({
        executionId: request.executionId,
        language: request.language,
        status: 'runtime_error',
        stdout: '',
        stderr: err.message || 'Worker execution failed.',
        exitCode: 1,
        durationMs: Math.round(performance.now() - start),
        truncatedOutput: false,
      });
    };

    worker.postMessage(request);
  });
}

export const HAS_CONFIGURED_API =
  Boolean(API_BASE) ||
  import.meta.env.VITE_SAME_ORIGIN_API === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.workers.dev'));

export async function checkSandboxHealth(): Promise<SandboxHealthStatus> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { sandbox?: SandboxHealthStatus };
    if (payload.sandbox) return payload.sandbox;
  } catch {
    // API or sandbox offline
  }

  return {
    online: false,
    languages: [],
    mode: 'unconfigured',
    message: 'Native C/C++/Java sandbox API is offline or unconfigured.',
    checkedAt: Date.now(),
  };
}

export async function executeCode(request: ExecutionRequest): Promise<ExecutionResult> {
  if (request.language === 'javascript' || request.language === 'typescript') {
    return runInTimeoutWorker(
      () => new Worker(new URL('./jsWorker.ts', import.meta.url), { type: 'module' }),
      request
    );
  }

  if (request.language === 'python') {
    return runInTimeoutWorker(
      () => new Worker(new URL('./pythonWorker.ts', import.meta.url), { type: 'module' }),
      {
        ...request,
        limits: {
          ...request.limits,
          // First Pyodide CDN cold-load can take up to 20s; user code timeout remains bounded
          timeoutMs: request.limits?.timeoutMs ?? 20000,
        },
      }
    );
  }

  if (request.language === 'sql') {
    return runInTimeoutWorker(
      () => new Worker(new URL('./sqlWorker.ts', import.meta.url), { type: 'module' }),
      request
    );
  }

  if (request.language === 'c' || request.language === 'cpp' || request.language === 'java') {
    try {
      const res = await fetch(`${API_BASE}/api/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(15_000),
      });
      return (await res.json()) as ExecutionResult;
    } catch (err) {
      return {
        executionId: request.executionId,
        language: request.language,
        status: 'unavailable',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Native sandbox unreachable.',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Native sandbox API is offline.',
      };
    }
  }

  return {
    executionId: request.executionId,
    language: request.language,
    status: 'unavailable',
    stdout: '',
    stderr: '',
    exitCode: null,
    durationMs: 0,
    truncatedOutput: false,
    unavailableReason: `Execution runtime for ${request.language} is not configured.`,
  };
}
