# VEXORA — Normalized Execution Trace Schema

## 1. Purpose

The `ExecutionTrace` contract decouples **language runtimes** from the **visualizer UI**. Each runtime adapter emits only events it genuinely observed; missing semantics (e.g., raw physical pointers in Python or SQL query internals) are never fabricated and are explicitly described in `coverage`.

## 2. Core TypeScript Schema (`packages/shared/src/trace/schema.ts`)

```ts
export type TraceEventType =
  | 'program_start'
  | 'program_end'
  | 'line'
  | 'scope_enter'
  | 'scope_exit'
  | 'function_enter'
  | 'function_exit'
  | 'var_create'
  | 'var_update'
  | 'var_destroy'
  | 'array_update'
  | 'object_update'
  | 'pointer_update'
  | 'stack_change'
  | 'exception'
  | 'return'
  | 'stdout'
  | 'sql_result';

export type ValueKind =
  | 'primitive'
  | 'array'
  | 'object'
  | 'reference'
  | 'pointer'
  | 'function'
  | 'null'
  | 'undefined';

export interface SerializedValue {
  kind: ValueKind;
  type: string;          // e.g. "int", "list", "number[]", "Node*"
  display: string;       // Bounded human-readable representation
  refId?: string;        // Heap / object identifier for reference & pointer graphs
  address?: string;      // Educational or observed address (never fabricated physical RAM)
  elements?: SerializedValue[];           // Bounded preview for arrays/lists
  entries?: Record<string, SerializedValue>; // Bounded preview for dicts/objects/structs
  truncated?: boolean;
}

export interface ExecutionEvent {
  id: number;            // Monotonically increasing 0..N-1
  type: TraceEventType;
  file: string;          // Relative project path
  line: number;          // 1-indexed source line (after source-map resolution)
  column?: number;
  timestampMs?: number;  // Relative ms from execution start
  frameId?: string;      // Active call frame ID
  data: {
    frameName?: string;
    depth?: number;
    scopeId?: string;
    varName?: string;
    previousValue?: SerializedValue;
    value?: SerializedValue;
    args?: Record<string, SerializedValue>;
    returnValue?: SerializedValue;
    index?: number | string;
    targetRefId?: string;
    errorType?: string;
    message?: string;
    output?: string;
    columns?: string[];
    rows?: unknown[][];
  };
}

export interface TraceCoverage {
  lineExecution: boolean;
  variables: boolean;
  callStack: boolean;
  heapModel: 'educational-references' | 'sandbox-observed' | 'none';
  pointers: boolean;
  recursion: boolean;
  limitations: string[]; // Displayed honestly to the user in the Visualizer
}

export interface ExecutionTrace {
  version: '1.0';
  executionId: string;
  language: string;
  entryFile: string;
  sourceMap?: Record<string, Record<number, number>>; // compiledLine -> sourceLine
  metadata: {
    runtimeName: string;
    runtimeVersion: string;
    durationMs: number;
    totalEvents: number;
    truncated: boolean;
    truncationReason?: 'max_events' | 'timeout' | 'output_limit';
  };
  coverage: TraceCoverage;
  events: ExecutionEvent[];
}
```

## 3. Adapter Rules & Validation

1. **Strict Validation**: Every trace produced by an adapter is validated by `validateExecutionTrace(trace)` (Zod schema) before reaching the visualizer store.
2. **Bounded Serialization**: Circular object graphs are broken via `visited` reference maps (`refId`); arrays/strings are bounded (e.g., max 64 elements previewed, `truncated: true` flag set) so serialization never OOMs the browser or exceeds Worker limits.
3. **No Invented Events**:
   - Python/JS adapters set `pointers: false` and `heapModel: 'educational-references'` (using object identity IDs `id(obj)` / `WeakMap` IDs).
   - C/C++ adapters only set `pointers: true` when real pointer values/targets are captured by the tracer; otherwise `coverage.limitations` explicitly explains what is omitted.
4. **Determinism**: Event IDs must be contiguous `0..events.length - 1` so the visualizer can build O(1) timeline scrub indices and periodic state checkpoints.
