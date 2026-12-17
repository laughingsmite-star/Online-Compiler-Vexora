import type {
  ExecutionEvent,
  ExecutionTrace,
  SerializedValue,
  SqlTableResult,
} from '@vexora/shared';

export interface TrackedVariable {
  name: string;
  value: SerializedValue;
  previousValue?: SerializedValue;
  status: 'unchanged' | 'created' | 'updated';
}

export interface StackFrameState {
  frameId: string;
  name: string;
  depth: number;
  line: number;
  locals: Record<string, TrackedVariable>;
}

export interface RecursionNode {
  id: string;
  parentId: string | null;
  name: string;
  depth: number;
  argsText: string;
  returnText?: string;
  status: 'active' | 'completed' | 'error';
}

export interface VisualizerFrameState {
  stepIndex: number;
  activeFile: string;
  activeLine: number;
  event: ExecutionEvent;
  callStack: StackFrameState[];
  heapObjects: Record<string, SerializedValue>;
  recursionNodes: RecursionNode[];
  sqlTables: SqlTableResult[];
  stdoutSoFar: string;
  errorMessage?: string;
  metrics: {
    steps: number;
    functionCalls: number;
    variableWrites: number;
    maxStackDepth: number;
  };
}

export interface TraceTimeline {
  trace: ExecutionTrace;
  checkpoints: Map<number, VisualizerFrameState>;
  checkpointInterval: number;
}

const CHECKPOINT_INTERVAL = 50;

function cloneFrameState(s: VisualizerFrameState): VisualizerFrameState {
  return {
    ...s,
    callStack: s.callStack.map((f) => ({
      ...f,
      locals: { ...f.locals },
    })),
    heapObjects: { ...s.heapObjects },
    recursionNodes: s.recursionNodes.map((n) => ({ ...n })),
    sqlTables: [...s.sqlTables],
    metrics: { ...s.metrics },
  };
}

function registerHeapRefs(
  heap: Record<string, SerializedValue>,
  val: SerializedValue | undefined
): void {
  if (!val) return;
  if (val.refId && (val.kind === 'array' || val.kind === 'object' || val.kind === 'reference')) {
    heap[val.refId] = val;
  }
  if (val.elements) {
    for (const el of val.elements) registerHeapRefs(heap, el);
  }
  if (val.entries) {
    for (const entryVal of Object.values(val.entries)) registerHeapRefs(heap, entryVal);
  }
}

export function createInitialFrameState(trace: ExecutionTrace): VisualizerFrameState {
  const firstEvent: ExecutionEvent = trace.events[0] ?? {
    id: 0,
    type: 'program_start',
    file: trace.entryFile,
    line: 1,
    data: {},
  };

  return {
    stepIndex: 0,
    activeFile: firstEvent.file,
    activeLine: Math.max(1, firstEvent.line),
    event: firstEvent,
    callStack: [
      {
        frameId: firstEvent.frameId ?? 'main',
        name: firstEvent.data.frameName ?? '<module>',
        depth: 0,
        line: Math.max(1, firstEvent.line),
        locals: {},
      },
    ],
    heapObjects: {},
    recursionNodes: [],
    sqlTables: [],
    stdoutSoFar: '',
    metrics: {
      steps: 0,
      functionCalls: 0,
      variableWrites: 0,
      maxStackDepth: 1,
    },
  };
}

export function applyTraceEvent(
  prev: VisualizerFrameState,
  event: ExecutionEvent,
  stepIndex: number
): VisualizerFrameState {
  const next = cloneFrameState(prev);
  next.stepIndex = stepIndex;
  next.event = event;
  next.activeFile = event.file;
  next.activeLine = Math.max(1, event.line || prev.activeLine);
  next.metrics.steps += 1;

  // Reset per-step change badges before applying this event
  for (const frame of next.callStack) {
    for (const varName of Object.keys(frame.locals)) {
      const existing = frame.locals[varName];
      if (existing) {
        frame.locals[varName] = { ...existing, status: 'unchanged', previousValue: undefined };
      }
    }
  }

  const topFrame = next.callStack[next.callStack.length - 1];
  if (topFrame) {
    topFrame.line = next.activeLine;
  }

  switch (event.type) {
    case 'function_enter': {
      const frameId = event.frameId ?? `frame-${stepIndex}`;
      const name = event.data.frameName ?? 'fn';
      const parentFrame = next.callStack[next.callStack.length - 1];
      const locals: Record<string, TrackedVariable> = {};
      if (event.data.args) {
        for (const [k, v] of Object.entries(event.data.args)) {
          locals[k] = { name: k, value: v, status: 'created' };
          registerHeapRefs(next.heapObjects, v);
        }
      }
      next.callStack.push({
        frameId,
        name,
        depth: next.callStack.length,
        line: next.activeLine,
        locals,
      });
      next.metrics.functionCalls += 1;
      next.metrics.maxStackDepth = Math.max(next.metrics.maxStackDepth, next.callStack.length);

      const argsText = event.data.args
        ? Object.entries(event.data.args)
            .map(([k, v]) => `${k}=${v.display}`)
            .join(', ')
        : '';
      next.recursionNodes.push({
        id: frameId,
        parentId: parentFrame && parentFrame.depth > 0 ? parentFrame.frameId : null,
        name,
        depth: next.callStack.length - 1,
        argsText,
        status: 'active',
      });
      break;
    }

    case 'function_exit':
    case 'return': {
      const targetId = event.frameId ?? topFrame?.frameId;
      const recNode = next.recursionNodes.find((n) => n.id === targetId);
      if (recNode) {
        recNode.status = 'completed';
        if (event.data.returnValue) {
          recNode.returnText = event.data.returnValue.display;
        }
      }
      if (event.type === 'function_exit' && next.callStack.length > 1) {
        next.callStack.pop();
      }
      break;
    }

    case 'var_create':
    case 'var_update':
    case 'array_update':
    case 'object_update': {
      const varName = event.data.varName;
      const val = event.data.value;
      if (varName && val) {
        const targetFrame =
          (event.frameId
            ? next.callStack.find((f) => f.frameId === event.frameId)
            : undefined) ?? next.callStack[next.callStack.length - 1];
        if (targetFrame) {
          const prevVar = targetFrame.locals[varName];
          targetFrame.locals[varName] = {
            name: varName,
            value: val,
            previousValue: event.data.previousValue ?? prevVar?.value,
            status: prevVar ? 'updated' : 'created',
          };
          registerHeapRefs(next.heapObjects, val);
          next.metrics.variableWrites += 1;
        }
      }
      break;
    }

    case 'var_destroy': {
      const varName = event.data.varName;
      if (varName && topFrame) {
        delete topFrame.locals[varName];
      }
      break;
    }

    case 'stdout': {
      if (event.data.output) {
        next.stdoutSoFar += event.data.output;
      }
      break;
    }

    case 'sql_result': {
      if (event.data.columns && event.data.rows) {
        next.sqlTables.push({
          statement: event.data.message ?? 'Query',
          columns: event.data.columns,
          rows: event.data.rows,
        });
      }
      break;
    }

    case 'exception': {
      next.errorMessage = event.data.message ?? event.data.errorType ?? 'Runtime Exception';
      if (topFrame) {
        const recNode = next.recursionNodes.find((n) => n.id === topFrame.frameId);
        if (recNode) recNode.status = 'error';
      }
      break;
    }

    default:
      break;
  }

  return next;
}

export function buildTraceTimeline(trace: ExecutionTrace): TraceTimeline {
  const checkpoints = new Map<number, VisualizerFrameState>();
  if (trace.events.length === 0) {
    checkpoints.set(0, createInitialFrameState(trace));
    return { trace, checkpoints, checkpointInterval: CHECKPOINT_INTERVAL };
  }

  let state = createInitialFrameState(trace);
  for (let i = 0; i < trace.events.length; i++) {
    const ev = trace.events[i]!;
    state = i === 0 ? applyTraceEvent(createInitialFrameState(trace), ev, 0) : applyTraceEvent(state, ev, i);
    if (i % CHECKPOINT_INTERVAL === 0) {
      checkpoints.set(i, cloneFrameState(state));
    }
  }

  return { trace, checkpoints, checkpointInterval: CHECKPOINT_INTERVAL };
}

export function getFrameStateAt(
  timeline: TraceTimeline,
  stepIndex: number
): VisualizerFrameState {
  const total = timeline.trace.events.length;
  if (total === 0) {
    return createInitialFrameState(timeline.trace);
  }
  const clamped = Math.max(0, Math.min(total - 1, stepIndex));
  const checkpointIdx =
    Math.floor(clamped / timeline.checkpointInterval) * timeline.checkpointInterval;
  let state = cloneFrameState(
    timeline.checkpoints.get(checkpointIdx) ?? createInitialFrameState(timeline.trace)
  );
  for (let i = checkpointIdx + 1; i <= clamped; i++) {
    const ev = timeline.trace.events[i];
    if (ev) {
      state = applyTraceEvent(state, ev, i);
    }
  }
  return state;
}
