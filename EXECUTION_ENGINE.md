# VEXORA — Universal Execution Engine

## 1. Design Goals

- **Unified Adapter Contract**: The IDE and Visualizer interact with a single `ExecutionAdapter` interface regardless of whether code runs in Browser WASM or an isolated Native Sandbox.
- **Zero Privileged Execution**: User code never runs inside the main React UI thread, never accesses host filesystem/env, and never runs inside Cloudflare Workers' isolate.
- **Honest Capability Registry**: Every language declares its exact supported capabilities so the UI never displays a broken Run button for an unconfigured runtime.

## 2. Central Language Capability Registry

Defined in `packages/shared/src/languages/registry.ts`:

```ts
export type LanguageId =
  | 'python' | 'c' | 'cpp' | 'java'
  | 'html' | 'css' | 'javascript' | 'typescript'
  | 'kotlin' | 'swift' | 'sql';

export interface LanguageCapabilities {
  syntax: boolean;          // Monaco tokenization & editing
  compile: boolean;         // Dedicated compilation step
  execute: boolean;         // Runtime currently available
  livePreview: boolean;     // Sandboxed DOM preview (HTML/CSS)
  trace: boolean;           // Produces normalized ExecutionEvents
  traceDepth: 'full' | 'basic' | 'none';
  runtimeTarget: 'browser-wasm' | 'browser-worker' | 'browser-iframe' | 'native-sandbox' | 'unconfigured';
}
```

### Initial Capability Matrix

| Language | Ext | Runtime Target | Syntax | Compile | Execute | Trace | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Python | `.py` | `browser-wasm` (Pyodide) | Yes | No | Yes | Full | `sys.settrace` instrumentation in Web Worker |
| JavaScript | `.js` | `browser-worker` | Yes | No | Yes | Full | Isolated Web Worker + Babel/Acorn AST instrumentation |
| TypeScript | `.ts` | `browser-worker` | Yes | Yes (transpile) | Yes | Full | `typescript` transpile + source-mapped AST trace |
| SQL | `.sql` | `browser-wasm` (`sql.js`) | Yes | No | Yes | Basic | Statement steps + result table diffs |
| HTML / CSS | `.html`, `.css` | `browser-iframe` | Yes | No | Live Preview | None | Sandboxed `<iframe sandbox="allow-scripts">` |
| C | `.c` | `native-sandbox` | Yes | Yes (`gcc`) | When sandbox online | Basic/Full* | Requires `apps/sandbox`; GDB/MI or instrumented trace |
| C++ | `.cpp` | `native-sandbox` | Yes | Yes (`g++`) | When sandbox online | Basic/Full* | Requires `apps/sandbox` |
| Java | `.java` | `native-sandbox` | Yes | Yes (`javac`) | When sandbox online | Basic* | Requires `apps/sandbox` |
| Kotlin | `.kt` | `unconfigured` | Yes | Future | No | None | Adapter stub & templates ready |
| Swift | `.swift` | `unconfigured` | Yes | Future | No | None | Adapter stub & templates ready |

*\*Native trace fidelity depends on sandbox instrumentation mode; unavailable trace capabilities are explicitly flagged in `traceCoverage`.*

## 3. Adapter Interface

```ts
export interface ExecutionRequest {
  executionId: string;
  language: LanguageId;
  files: Array<{ path: string; content: string }>;
  entryFile: string;
  stdin: string;
  mode: 'run' | 'trace' | 'judge';
  limits: {
    timeoutMs: number;      // e.g., 5000ms interactive, 2000ms judge
    memoryMb: number;       // e.g., 128MB
    maxOutputBytes: number; // e.g., 65536 bytes
    maxTraceEvents: number; // e.g., 5000 events
  };
}

export interface ExecutionResult {
  executionId: string;
  status: 'ok' | 'compile_error' | 'runtime_error' | 'tle' | 'mle' | 'unavailable';
  stdout: string;
  stderr: string;
  compileOutput?: string;
  exitCode: number | null;
  durationMs: number;
  memoryKb?: number;
  truncatedOutput: boolean;
  trace?: ExecutionTrace;
}
```

## 4. Browser Runtime Isolation Details

1. **Python (Pyodide Web Worker)**:
   - Runs inside a dedicated module Web Worker (never main thread).
   - Terminated via `worker.terminate()` on timeout (`timeoutMs`) to halt infinite loops cleanly.
   - `stdin` pre-buffered via custom `sys.stdin`; `stdout`/`stderr` captured into bounded ring buffers.
   - Tracing uses a custom `sys.settrace` hook filtering out standard library internals and capping events at `maxTraceEvents`.
2. **JavaScript / TypeScript (Isolated Worker)**:
   - TypeScript transpiled to JS with inline line mapping.
   - AST instrumentation injects deterministic step checkpoints (`__vx_step`, `__vx_enter`, `__vx_exit`, `__vx_assign`, `__vx_throw`) with loop-iteration guard against infinite loops.
   - Runs inside a sandboxed Web Worker with `fetch`, `XMLHttpRequest`, `importScripts`, and `WebSocket` shadowed/disabled for user code.
3. **SQL (SQLite WASM)**:
   - In-memory ephemeral SQLite database per execution (optionally seeded with schema script).
   - Emits statement-level trace events + table snapshots after each DML/DDL statement.
4. **HTML / CSS**:
   - Bundled into `srcdoc` inside `<iframe sandbox="allow-scripts">` (no `allow-same-origin`, no `allow-top-navigation`).

## 5. Native Sandbox Service (`apps/sandbox`)

- Deployed independently of Cloudflare Workers (Docker container on local host during dev, or free-tier VM / replaceable Judge0-compatible endpoint in prod).
- **Resource Enforcement**:
  - Dedicated temporary working directory per job, wiped immediately after run.
  - Non-root execution user (`nobody` / sandbox UID).
  - `--network=none`, read-only rootfs, writable `/tmp` capped at e.g. 16 MB.
  - `ulimit` / cgroup caps: CPU time (`RLIMIT_CPU`), memory (`RLIMIT_AS`), max processes (`RLIMIT_NPROC` = 1 for C/C++), max output bytes (`64 KB`).
- **Health & Fallback**:
  - `GET /health` probed by Cloudflare Worker (`apps/api`) and surfaced cleanly in the IDE Status console.
  - When `SANDBOX_URL` is unconfigured or unreachable, `/api/execute` returns `{ status: 'unavailable', reason: 'Native sandbox not configured' }`, and the IDE disables native Run buttons with a clear badge explaining why.
  - **Windows Host Note**: On Windows machines with Smart App Control / WDAC enabled, freshly compiled unsigned `.exe` files in `%TEMP%` may be blocked by OS policy (`spawn UNKNOWN`); run `apps/sandbox` inside its Linux Docker container (`apps/sandbox/Dockerfile`) for full C/C++ native execution.
