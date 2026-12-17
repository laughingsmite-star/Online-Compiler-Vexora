import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Layers, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { validateExecutionTrace, type ExecutionTrace } from '@vexora/shared';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

const SAMPLE_TRACE: ExecutionTrace = {
  version: '1.0',
  executionId: 'demo-binary-search',
  language: 'python',
  entryFile: 'binary_search.py',
  metadata: {
    runtimeName: 'schema-sample',
    runtimeVersion: '1.0',
    durationMs: 4,
    totalEvents: 5,
    truncated: false,
  },
  coverage: {
    lineExecution: true,
    variables: true,
    callStack: true,
    heapModel: 'educational-references',
    pointers: false,
    recursion: false,
    limitations: [
      'Phase 1 displays a schema-validated sample trace. Live Pyodide/Worker execution tracing connects in Phase 2–3.',
    ],
  },
  events: [
    {
      id: 0,
      type: 'program_start',
      file: 'binary_search.py',
      line: 1,
      frameId: 'main',
      data: { frameName: '<module>', depth: 0 },
    },
    {
      id: 1,
      type: 'function_enter',
      file: 'binary_search.py',
      line: 1,
      frameId: 'bs-1',
      data: {
        frameName: 'binary_search',
        depth: 1,
        args: {
          target: { kind: 'primitive', type: 'int', display: '23' },
        },
      },
    },
    {
      id: 2,
      type: 'var_create',
      file: 'binary_search.py',
      line: 2,
      frameId: 'bs-1',
      data: {
        varName: 'left',
        value: { kind: 'primitive', type: 'int', display: '0' },
      },
    },
    {
      id: 3,
      type: 'var_update',
      file: 'binary_search.py',
      line: 4,
      frameId: 'bs-1',
      data: {
        varName: 'mid',
        previousValue: { kind: 'undefined', type: 'unset', display: 'unset' },
        value: { kind: 'primitive', type: 'int', display: '3' },
      },
    },
    {
      id: 4,
      type: 'return',
      file: 'binary_search.py',
      line: 6,
      frameId: 'bs-1',
      data: {
        returnValue: { kind: 'primitive', type: 'int', display: '5' },
      },
    },
  ],
};

export function VisualizerPage() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const validation = useMemo(() => validateExecutionTrace(SAMPLE_TRACE), []);
  const event = SAMPLE_TRACE.events[step] ?? SAMPLE_TRACE.events[0]!;

  React.useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStep((s) => {
        if (s >= SAMPLE_TRACE.events.length - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [playing]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Execution Visualizer — VEXORA"
        description="Step forward and backward through normalized ExecutionTrace events, variables, and call stacks."
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="cyan">Normalized ExecutionTrace v{SAMPLE_TRACE.version}</Badge>
          <h1
            className="text-3xl font-bold text-[var(--vx-text)] mt-2 mb-1"
            style={{ fontFamily: 'var(--vx-font-display)' }}
          >
            Code Execution Visualizer
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Trace-driven timeline inspection. Full live runtime adapters and D3 data-structure
            canvases roll out in Phase 3.
          </p>
        </div>
        <Link
          to="/playground"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white text-sm font-medium no-underline hover:brightness-110"
        >
          Open in IDE
        </Link>
      </div>

      <Panel className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Restart trace"
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-label="Previous trace step"
            disabled={step === 0}
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.max(0, s - 1));
            }}
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-label="Next trace step"
            disabled={step === SAMPLE_TRACE.events.length - 1}
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.min(SAMPLE_TRACE.events.length - 1, s + 1));
            }}
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <label className="flex items-center gap-3 flex-1 max-w-md text-xs text-[var(--vx-text-muted)]">
          <span>Timeline</span>
          <input
            type="range"
            min={0}
            max={SAMPLE_TRACE.events.length - 1}
            value={step}
            onChange={(e) => {
              setPlaying(false);
              setStep(Number(e.target.value));
            }}
            className="w-full"
          />
          <span className="font-mono text-[var(--vx-text)]">
            {step + 1}/{SAMPLE_TRACE.events.length}
          </span>
        </label>

        <Badge tone={validation.valid ? 'green' : 'red'}>
          Schema: {validation.valid ? 'Valid' : 'Invalid'}
        </Badge>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--vx-text)] m-0 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
              Current ExecutionEvent
            </h2>
            <span className="font-mono text-xs text-[var(--vx-text-muted)]">
              {event.file}:{event.line}
            </span>
          </div>
          <pre className="p-4 rounded-[var(--vx-radius-md)] bg-[var(--vx-bg)] border border-[var(--vx-border)] text-xs overflow-x-auto m-0">
            {JSON.stringify(event, null, 2)}
          </pre>
        </Panel>

        <Panel className="lg:col-span-5 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[var(--vx-text)] m-0 flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--vx-violet)]" aria-hidden="true" />
            Trace Coverage &amp; Limitations
          </h2>
          <div className="flex flex-wrap gap-2">
            <Badge tone={SAMPLE_TRACE.coverage.lineExecution ? 'green' : 'neutral'}>
              Lines: {SAMPLE_TRACE.coverage.lineExecution ? 'Supported' : 'No'}
            </Badge>
            <Badge tone={SAMPLE_TRACE.coverage.variables ? 'green' : 'neutral'}>
              Variables: {SAMPLE_TRACE.coverage.variables ? 'Supported' : 'No'}
            </Badge>
            <Badge tone={SAMPLE_TRACE.coverage.callStack ? 'green' : 'neutral'}>
              Call Stack: {SAMPLE_TRACE.coverage.callStack ? 'Supported' : 'No'}
            </Badge>
            <Badge tone="amber">Pointers: {SAMPLE_TRACE.coverage.pointers ? 'Yes' : 'Not captured'}</Badge>
          </div>
          <ul className="text-xs text-[var(--vx-text-muted)] space-y-1.5 pl-4 m-0">
            {SAMPLE_TRACE.coverage.limitations.map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
