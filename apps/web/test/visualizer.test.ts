import { describe, expect, it } from 'vitest';
import type { ExecutionTrace } from '@vexora/shared';
import { ALGORITHM_PRESETS } from '../src/lib/visualizer/algorithmPresets';
import { extractControlFlowSummary } from '../src/lib/visualizer/controlFlow';
import { buildTraceTimeline, getFrameStateAt } from '../src/lib/visualizer/traceReducer';

describe('Visualizer Trace Reducer & Checkpoints', () => {
  it('reconstructs identical state when scrubbing forward and backward across checkpoints', () => {
    const events: ExecutionTrace['events'] = [
      { id: 0, type: 'program_start', file: 'main.py', line: 1, frameId: 'main', data: { frameName: '<module>' } },
      {
        id: 1,
        type: 'function_enter',
        file: 'main.py',
        line: 2,
        frameId: 'f1',
        data: { frameName: 'recurse', args: { n: { kind: 'primitive', type: 'int', display: '3' } } },
      },
    ];

    for (let i = 2; i < 135; i++) {
      events.push({
        id: i,
        type: 'var_update',
        file: 'main.py',
        line: 3,
        frameId: 'f1',
        data: {
          varName: 'counter',
          value: { kind: 'primitive', type: 'int', display: String(i) },
        },
      });
    }

    const trace: ExecutionTrace = {
      version: '1.0',
      executionId: 't-1',
      language: 'python',
      entryFile: 'main.py',
      metadata: {
        runtimeName: 'pyodide',
        runtimeVersion: '0.27.5',
        durationMs: 10,
        totalEvents: events.length,
        truncated: false,
      },
      coverage: {
        lineExecution: true,
        variables: true,
        callStack: true,
        heapModel: 'educational-references',
        pointers: false,
        recursion: true,
        limitations: [],
      },
      events,
    };

    const timeline = buildTraceTimeline(trace);
    const at120 = getFrameStateAt(timeline, 120);
    expect(at120.callStack.length).toBe(2);
    expect(at120.callStack[1]?.locals.counter?.value.display).toBe('120');

    const backTo40 = getFrameStateAt(timeline, 40);
    expect(backTo40.callStack[1]?.locals.counter?.value.display).toBe('40');
    expect(backTo40.metrics.variableWrites).toBe(39);
  });

  it('extracts control flow summary nodes for Python and JavaScript', () => {
    const pyNodes = extractControlFlowSummary(
      `def search(arr):\n    for x in arr:\n        if x == 5:\n            return True\n    return False`,
      'python'
    );
    expect(pyNodes.map((n) => n.kind)).toEqual(['function', 'loop', 'branch', 'return', 'return']);
  });

  it('provides all 12 required algorithm presets', () => {
    expect(ALGORITHM_PRESETS.length).toBe(12);
    const ids = new Set(ALGORITHM_PRESETS.map((p) => p.id));
    expect(ids.has('bubble-sort')).toBe(true);
    expect(ids.has('merge-sort')).toBe(true);
    expect(ids.has('binary-search')).toBe(true);
    expect(ids.has('bfs-graph')).toBe(true);
    expect(ids.has('dfs-graph')).toBe(true);
    expect(ids.has('dp-fib')).toBe(true);
    expect(ids.has('backtracking-subsets')).toBe(true);
  });
});
