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
  type: string;
  display: string;
  refId?: string;
  address?: string;
  elements?: SerializedValue[];
  entries?: Record<string, SerializedValue>;
  truncated?: boolean;
}

export interface ExecutionEventData {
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
}

export interface ExecutionEvent {
  id: number;
  type: TraceEventType;
  file: string;
  line: number;
  column?: number;
  timestampMs?: number;
  frameId?: string;
  data: ExecutionEventData;
}

export interface TraceCoverage {
  lineExecution: boolean;
  variables: boolean;
  callStack: boolean;
  heapModel: 'educational-references' | 'sandbox-observed' | 'none';
  pointers: boolean;
  recursion: boolean;
  limitations: string[];
}

export interface ExecutionTrace {
  version: '1.0';
  executionId: string;
  language: string;
  entryFile: string;
  sourceMap?: Record<string, Record<number, number>>;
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

export interface TraceValidationResult {
  valid: boolean;
  errors: string[];
}

const VALID_EVENT_TYPES = new Set<string>([
  'program_start',
  'program_end',
  'line',
  'scope_enter',
  'scope_exit',
  'function_enter',
  'function_exit',
  'var_create',
  'var_update',
  'var_destroy',
  'array_update',
  'object_update',
  'pointer_update',
  'stack_change',
  'exception',
  'return',
  'stdout',
  'sql_result',
]);

export function validateExecutionTrace(trace: unknown): TraceValidationResult {
  const errors: string[] = [];
  if (!trace || typeof trace !== 'object') {
    return { valid: false, errors: ['Trace must be an object.'] };
  }
  const t = trace as Partial<ExecutionTrace>;
  if (t.version !== '1.0') errors.push('Trace version must be "1.0".');
  if (!t.executionId || typeof t.executionId !== 'string') errors.push('Missing executionId.');
  if (!t.language || typeof t.language !== 'string') errors.push('Missing language.');
  if (!t.entryFile || typeof t.entryFile !== 'string') errors.push('Missing entryFile.');
  if (!t.coverage || typeof t.coverage !== 'object') errors.push('Missing coverage metadata.');
  if (!Array.isArray(t.events)) {
    errors.push('Trace events must be an array.');
    return { valid: false, errors };
  }

  for (let i = 0; i < t.events.length; i++) {
    const ev = t.events[i];
    if (!ev || typeof ev !== 'object') {
      errors.push(`Event at index ${i} is not an object.`);
      break;
    }
    if (ev.id !== i) {
      errors.push(`Event at index ${i} has non-contiguous id ${String(ev.id)}.`);
      break;
    }
    if (!VALID_EVENT_TYPES.has(ev.type)) {
      errors.push(`Event ${i} has invalid type "${String(ev.type)}".`);
      break;
    }
    if (typeof ev.file !== 'string' || typeof ev.line !== 'number' || ev.line < 0) {
      errors.push(`Event ${i} has invalid file or line.`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}
