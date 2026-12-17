import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, GitBranch, Layers, MemoryStick, Play, Workflow } from 'lucide-react';
import { validateExecutionTrace, type ExecutionTrace, type LanguageId } from '@vexora/shared';
import { executeCode } from '@/lib/execution/executionManager';
import { recordGuestContribution } from '@/lib/guestActivity';
import { ALGORITHM_PRESETS } from '@/lib/visualizer/algorithmPresets';
import { extractControlFlowSummary } from '@/lib/visualizer/controlFlow';
import { buildTraceTimeline, getFrameStateAt } from '@/lib/visualizer/traceReducer';
import { TimelineControls } from '@/components/visualizer/TimelineControls';
import {
  CallStackView,
  ControlFlowAndComplexityView,
  DataStructureView,
  MemoryExplorerView,
  RecursionTreeView,
  VariableInspectorView,
} from '@/components/visualizer/VisualizerPanels';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/cn';

type VisualizerTab = 'structures' | 'variables' | 'stack' | 'memory' | 'recursion' | 'complexity';

export function VisualizerPage() {
  const { reducedMotion } = useTheme();
  const [searchParams] = useSearchParams();
  const initialPresetId = searchParams.get('preset') ?? 'bubble-sort';
  const initialPreset =
    ALGORITHM_PRESETS.find((p) => p.id === initialPresetId) ?? ALGORITHM_PRESETS[0]!;

  const [selectedPresetId, setSelectedPresetId] = useState(initialPreset.id);
  const [language, setLanguage] = useState<LanguageId>(initialPreset.language);
  const [code, setCode] = useState(initialPreset.code);
  const [trace, setTrace] = useState<ExecutionTrace | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isTracing, setIsTracing] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [activeTab, setActiveTab] = useState<VisualizerTab>('structures');

  const activePreset = useMemo(
    () => ALGORITHM_PRESETS.find((p) => p.id === selectedPresetId),
    [selectedPresetId]
  );

  async function runTrace(
    targetCode: string = code,
    targetLang: LanguageId = language
  ) {
    setIsTracing(true);
    setIsPlaying(false);
    setErrorMsg(null);
    const ext = targetLang === 'python' ? 'py' : targetLang === 'typescript' ? 'ts' : targetLang === 'sql' ? 'sql' : 'js';
    const entryFile = `trace.${ext}`;

    const res = await executeCode({
      executionId: crypto.randomUUID?.() ?? `viz-${Date.now()}`,
      language: targetLang,
      entryFile,
      files: [{ path: entryFile, content: targetCode }],
      stdin: '',
      mode: 'trace',
    });

    setIsTracing(false);
    if (res.trace) {
      const check = validateExecutionTrace(res.trace);
      if (!check.valid) {
        setErrorMsg(`Trace validation failed: ${check.errors.join(', ')}`);
        return;
      }
      setTrace(res.trace);
      setStepIndex(0);
      recordGuestContribution('visualization', `viz:${targetLang}:${targetCode.length}`, 1);
    } else {
      setErrorMsg(res.stderr || res.compileOutput || res.unavailableReason || 'No trace generated.');
    }
  }

  useEffect(() => {
    void runTrace(initialPreset.code, initialPreset.language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const timeline = useMemo(() => (trace ? buildTraceTimeline(trace) : null), [trace]);
  const frameState = useMemo(
    () => (timeline ? getFrameStateAt(timeline, stepIndex) : null),
    [timeline, stepIndex]
  );
  const cfgNodes = useMemo(() => extractControlFlowSummary(code, language), [code, language]);

  useEffect(() => {
    if (!isPlaying || !trace) return;
    const baseMs = reducedMotion ? 900 : 650;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= trace.events.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, Math.max(120, Math.round(baseMs / speed)));
    return () => window.clearInterval(id);
  }, [isPlaying, speed, trace, reducedMotion]);

  const codeLines = useMemo(() => code.split('\n'), [code]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-5">
      <PageMeta
        title="Execution Visualizer — VEXORA"
        description="Step forward and backward through real execution traces: variables, call stack, recursion tree, memory model, and data structures."
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="cyan">Universal Execution Visualizer</Badge>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[var(--vx-text)] mt-2 mb-1"
            style={{ fontFamily: 'var(--vx-font-display)' }}
          >
            Code Execution Visualizer
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Execute real Python, JavaScript, TypeScript, or SQL programs and scrub every captured
            line, variable, stack frame, and data structure mutation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Algorithm preset"
            value={selectedPresetId}
            onChange={(e) => {
              const next = ALGORITHM_PRESETS.find((p) => p.id === e.target.value);
              if (next) {
                setSelectedPresetId(next.id);
                setLanguage(next.language);
                setCode(next.code);
                void runTrace(next.code, next.language);
              }
            }}
            className="bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-3 py-2 text-xs"
          >
            {ALGORITHM_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.category}: {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Visualizer language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageId)}
            className="bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2.5 py-2 text-xs"
          >
            <option value="javascript">JavaScript (.js)</option>
            <option value="typescript">TypeScript (.ts)</option>
            <option value="python">Python (.py)</option>
            <option value="sql">SQL (.sql)</option>
          </select>

          <Button
            size="md"
            variant="primary"
            disabled={isTracing}
            onClick={() => void runTrace()}
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isTracing ? 'Tracing...' : 'Trace Execution'}</span>
          </Button>

          <Link
            to="/playground"
            className="inline-flex items-center px-3.5 py-2 rounded-[var(--vx-radius-md)] border border-[var(--vx-border)] text-xs font-medium text-[var(--vx-text)] no-underline hover:bg-[var(--vx-surface-2)]"
          >
            Open IDE
          </Link>
        </div>
      </div>

      {trace && (
        <TimelineControls
          stepIndex={stepIndex}
          totalSteps={trace.events.length}
          isPlaying={isPlaying}
          speed={speed}
          onStepChange={(s) => {
            setIsPlaying(false);
            setStepIndex(s);
          }}
          onTogglePlay={() => {
            if (stepIndex >= trace.events.length - 1) setStepIndex(0);
            setIsPlaying((p) => !p);
          }}
          onRestart={() => {
            setIsPlaying(false);
            setStepIndex(0);
          }}
          onSpeedChange={setSpeed}
        />
      )}

      {errorMsg && (
        <Panel className="p-4 border-red-500/40 bg-red-500/10 text-xs text-[var(--vx-red)]">
          {errorMsg}
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Active-Line Source Trace + Editable Source */}
        <Panel className="lg:col-span-5 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--vx-text)]">
              {activePreset?.name ?? 'Custom Program'}
            </span>
            {frameState && (
              <Badge tone="violet">
                Line {frameState.activeLine} • {frameState.event.type}
              </Badge>
            )}
          </div>

          <div className="p-3 bg-[var(--vx-bg)] font-mono text-xs leading-6 overflow-x-auto max-h-80 overflow-y-auto border-b border-[var(--vx-border)]">
            {codeLines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const isCurrent = frameState?.activeLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={cn(
                    'flex items-center gap-3 px-2 rounded',
                    isCurrent
                      ? 'bg-violet-500/20 border-l-2 border-[var(--vx-violet)] text-[var(--vx-text)]'
                      : 'text-[var(--vx-text-muted)]'
                  )}
                >
                  <span className="w-6 text-right select-none text-[var(--vx-text-subtle)]">
                    {lineNum}
                  </span>
                  <code className="whitespace-pre">{lineText || ' '}</code>
                </div>
              );
            })}
          </div>

          <div className="p-3 space-y-2">
            <label
              htmlFor="viz-code-editor"
              className="block text-[11px] font-medium text-[var(--vx-text-muted)]"
            >
              Edit Code &amp; Re-Trace
            </label>
            <textarea
              id="viz-code-editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={7}
              className="w-full p-2.5 rounded-[var(--vx-radius-sm)] bg-[var(--vx-bg)] border border-[var(--vx-border)] font-mono text-xs text-[var(--vx-text)] resize-y"
            />
          </div>
        </Panel>

        {/* Right: Multi-Faceted Visualizer Views */}
        <Panel className="lg:col-span-7 overflow-hidden">
          <div
            role="tablist"
            aria-label="Visualizer views"
            className="px-2 border-b border-[var(--vx-border)] flex items-center gap-1 overflow-x-auto bg-[var(--vx-surface-2)]"
          >
            {(
              [
                ['structures', 'Data Structures', Eye],
                ['variables', 'Variables', Layers],
                ['stack', 'Call Stack', Layers],
                ['memory', 'Memory', MemoryStick],
                ['recursion', 'Recursion Tree', GitBranch],
                ['complexity', 'Flow & Stats', Workflow],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium bg-transparent border-0 border-b-2 cursor-pointer shrink-0',
                  activeTab === id
                    ? 'border-[var(--vx-cyan)] text-[var(--vx-text)]'
                    : 'border-transparent text-[var(--vx-text-muted)] hover:text-[var(--vx-text)]'
                )}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4">
            {frameState && trace ? (
              <>
                {activeTab === 'structures' && <DataStructureView state={frameState} />}
                {activeTab === 'variables' && <VariableInspectorView state={frameState} />}
                {activeTab === 'stack' && <CallStackView state={frameState} />}
                {activeTab === 'memory' && (
                  <MemoryExplorerView state={frameState} coverage={trace.coverage} />
                )}
                {activeTab === 'recursion' && <RecursionTreeView state={frameState} />}
                {activeTab === 'complexity' && (
                  <ControlFlowAndComplexityView
                    cfgNodes={cfgNodes}
                    state={frameState}
                    theoreticalTime={activePreset?.theoreticalTime}
                    theoreticalSpace={activePreset?.theoreticalSpace}
                  />
                )}

                {frameState.stdoutSoFar && (
                  <div className="pt-3 border-t border-[var(--vx-border)]">
                    <div className="text-[11px] font-semibold text-[var(--vx-text-muted)] mb-1">
                      Stdout at Step {stepIndex + 1}
                    </div>
                    <pre className="p-2.5 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)] text-xs font-mono m-0 whitespace-pre-wrap">
                      {frameState.stdoutSoFar}
                    </pre>
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--vx-border)] text-[11px] text-[var(--vx-text-subtle)] space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      Runtime: {trace.metadata.runtimeName} ({trace.metadata.totalEvents} events,{' '}
                      {trace.metadata.durationMs} ms)
                    </span>
                    {trace.metadata.truncated && <Badge tone="amber">Trace Capped</Badge>}
                  </div>
                  {trace.coverage.limitations.map((lim) => (
                    <div key={lim}>• {lim}</div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--vx-text-muted)] m-0">
                Click <strong>Trace Execution</strong> to record and visualize execution events.
              </p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
