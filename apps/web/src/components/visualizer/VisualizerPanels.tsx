import React, { useMemo } from 'react';
import * as d3 from 'd3';
import type { TraceCoverage } from '@vexora/shared';
import type {
  RecursionNode,
  VisualizerFrameState,
} from '@/lib/visualizer/traceReducer';
import type { ControlFlowNode } from '@/lib/visualizer/controlFlow';
import { Badge, Panel } from '@/components/ui/Primitives';

export function VariableInspectorView({ state }: { state: VisualizerFrameState }) {
  const framesWithVars = [...state.callStack].reverse();

  return (
    <div className="space-y-3">
      {framesWithVars.map((frame) => {
        const entries = Object.values(frame.locals);
        return (
          <div
            key={frame.frameId}
            className="rounded-[var(--vx-radius-md)] border border-[var(--vx-border)] bg-[var(--vx-bg)] overflow-hidden"
          >
            <div className="px-3 py-1.5 bg-[var(--vx-surface-2)] border-b border-[var(--vx-border)] flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-[var(--vx-text)]">{frame.name}</span>
              <span className="text-[var(--vx-text-subtle)]">Line {frame.line}</span>
            </div>
            {entries.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[var(--vx-text-subtle)] m-0">
                No local variables in scope yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--vx-border)]/60">
                {entries.map((v) => (
                  <div key={v.name} className="px-3 py-2 text-xs flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[var(--vx-cyan)]">
                          {v.name}
                        </span>
                        <span className="text-[11px] text-[var(--vx-text-subtle)]">
                          {v.value.type}
                        </span>
                        {v.status !== 'unchanged' && (
                          <Badge tone={v.status === 'created' ? 'green' : 'amber'}>
                            {v.status === 'created' ? 'NEW' : 'UPDATED'}
                          </Badge>
                        )}
                      </div>
                      {v.previousValue && (
                        <div className="text-[11px] font-mono text-[var(--vx-text-subtle)] mt-0.5 line-through">
                          {v.previousValue.display}
                        </div>
                      )}
                    </div>
                    <code className="font-mono text-[var(--vx-text)] break-all text-right">
                      {v.value.display}
                    </code>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CallStackView({ state }: { state: VisualizerFrameState }) {
  const frames = [...state.callStack].reverse();
  return (
    <div className="space-y-2">
      {frames.map((frame, idx) => (
        <div
          key={frame.frameId}
          className={`p-3 rounded-[var(--vx-radius-md)] border text-xs ${
            idx === 0
              ? 'border-[var(--vx-violet)] bg-violet-500/10'
              : 'border-[var(--vx-border)] bg-[var(--vx-bg)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-[var(--vx-text)]">
              #{frame.depth} {frame.name}
            </span>
            <Badge tone={idx === 0 ? 'violet' : 'neutral'}>
              {idx === 0 ? 'Active' : `Line ${frame.line}`}
            </Badge>
          </div>
          <div className="mt-1.5 text-[11px] font-mono text-[var(--vx-text-muted)]">
            {Object.values(frame.locals)
              .map((v) => `${v.name}=${v.value.display}`)
              .join(', ') || '(no locals)'}
          </div>
        </div>
      ))}
    </div>
  );
}

export function MemoryExplorerView({
  state,
  coverage,
}: {
  state: VisualizerFrameState;
  coverage: TraceCoverage;
}) {
  const heapEntries = Object.entries(state.heapObjects);

  return (
    <div className="space-y-3">
      <div className="p-2.5 rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[11px] text-[var(--vx-text-muted)]">
        {coverage.heapModel === 'educational-references'
          ? 'Educational Stack & Reference Model: Object IDs represent runtime object identity, not physical RAM.'
          : coverage.heapModel === 'sandbox-observed'
            ? 'Observed sandbox memory model.'
            : 'Heap reference diagram unavailable for this language.'}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Panel className="p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--vx-text)]">Stack Frames</div>
          {state.callStack.map((frame) => (
            <div
              key={frame.frameId}
              className="p-2 rounded bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-xs space-y-1"
            >
              <div className="font-mono font-semibold text-[var(--vx-violet)]">{frame.name}</div>
              {Object.values(frame.locals).map((v) => (
                <div key={v.name} className="flex justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[var(--vx-text-muted)]">{v.name}</span>
                  <span className="text-[var(--vx-cyan)]">
                    {v.value.refId ? `→ ${v.value.refId}` : v.value.display}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </Panel>

        <Panel className="p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--vx-text)]">
            Heap / Reference Objects ({heapEntries.length})
          </div>
          {heapEntries.length === 0 ? (
            <p className="text-xs text-[var(--vx-text-subtle)] m-0">
              No arrays or heap objects allocated at this step.
            </p>
          ) : (
            heapEntries.map(([refId, obj]) => (
              <div
                key={refId}
                className="p-2 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)] text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[var(--vx-amber)]">{refId}</span>
                  <span className="text-[var(--vx-text-subtle)]">{obj.type}</span>
                </div>
                <div className="font-mono text-[11px] text-[var(--vx-text)] break-all">
                  {obj.display}
                </div>
              </div>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}

export function DataStructureView({ state }: { state: VisualizerFrameState }) {
  const arrays = useMemo(() => {
    const found: Array<{ name: string; values: string[]; numeric: number[] | null }> = [];
    for (const frame of state.callStack) {
      for (const v of Object.values(frame.locals)) {
        if (v.value.kind === 'array' && v.value.elements) {
          const displays = v.value.elements.map((e) => e.display);
          const nums = v.value.elements.map((e) => Number(e.display));
          const allNumeric = nums.length > 0 && nums.every((n) => Number.isFinite(n));
          found.push({
            name: `${frame.name}.${v.name}`,
            values: displays,
            numeric: allNumeric ? nums : null,
          });
        }
      }
    }
    return found;
  }, [state.callStack]);

  if (state.sqlTables.length > 0) {
    return (
      <div className="space-y-3">
        {state.sqlTables.map((tbl, i) => (
          <Panel key={i} className="p-3 overflow-x-auto">
            <div className="text-[11px] font-mono text-[var(--vx-text-muted)] mb-2">
              {tbl.statement}
            </div>
            <table className="w-full text-xs border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--vx-border)]">
                  {tbl.columns.map((c) => (
                    <th key={c} scope="col" className="px-2 py-1 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tbl.rows.map((r, rIdx) => (
                  <tr key={rIdx} className="border-b border-[var(--vx-border)]/50">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2 py-1 font-mono">
                        {String(cell ?? 'NULL')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        ))}
      </div>
    );
  }

  if (arrays.length === 0) {
    return (
      <p className="text-xs text-[var(--vx-text-muted)] m-0">
        No active arrays or tables at this execution step.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {arrays.map((arr) => {
        const maxVal = arr.numeric ? Math.max(1, ...arr.numeric.map((n) => Math.abs(n))) : 1;
        return (
          <Panel key={arr.name} className="p-3 space-y-2">
            <div className="text-xs font-mono font-semibold text-[var(--vx-cyan)]">{arr.name}</div>
            {arr.numeric && arr.numeric.length <= 40 && (
              <div className="flex items-end gap-1.5 h-28 px-2 py-2 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)]">
                {arr.numeric.map((num, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 min-w-4">
                    <span className="text-[10px] font-mono text-[var(--vx-text-muted)]">{num}</span>
                    <div
                      className="w-full rounded-t bg-[var(--vx-violet)] transition-all duration-200"
                      style={{ height: `${Math.max(8, (Math.abs(num) / maxVal) * 68)}px` }}
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {arr.values.map((val, idx) => (
                <div
                  key={idx}
                  className="px-2 py-1 rounded border border-[var(--vx-border)] bg-[var(--vx-surface-2)] text-center font-mono text-[11px]"
                >
                  <div className="text-[var(--vx-text)]">{val}</div>
                  <div className="text-[9px] text-[var(--vx-text-subtle)]">[{idx}]</div>
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

interface TreeHierarchyDatum {
  id: string;
  label: string;
  status: RecursionNode['status'];
  returnText?: string;
  children?: TreeHierarchyDatum[];
}

export function RecursionTreeView({ state }: { state: VisualizerFrameState }) {
  const layout = useMemo(() => {
    if (state.recursionNodes.length === 0) return null;
    const nodeMap = new Map<string, TreeHierarchyDatum>();
    for (const rn of state.recursionNodes) {
      nodeMap.set(rn.id, {
        id: rn.id,
        label: `${rn.name}(${rn.argsText})`,
        status: rn.status,
        returnText: rn.returnText,
        children: [],
      });
    }
    const roots: TreeHierarchyDatum[] = [];
    for (const rn of state.recursionNodes) {
      const item = nodeMap.get(rn.id)!;
      const parent = rn.parentId ? nodeMap.get(rn.parentId) : undefined;
      if (parent) parent.children!.push(item);
      else roots.push(item);
    }

    const rootData: TreeHierarchyDatum =
      roots.length === 1
        ? roots[0]!
        : { id: 'root', label: '<program>', status: 'completed', children: roots };

    const hierarchy = d3.hierarchy(rootData);
    const width = Math.max(360, hierarchy.leaves().length * 115);
    const height = Math.max(180, (hierarchy.height + 1) * 70);
    const treeLayout = d3.tree<TreeHierarchyDatum>().size([width - 40, height - 60]);
    const laidOut = treeLayout(hierarchy);
    return { laidOut, width, height };
  }, [state.recursionNodes]);

  if (!layout) {
    return (
      <p className="text-xs text-[var(--vx-text-muted)] m-0">
        No function calls recorded yet. Step forward to watch the call/recursion tree expand.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[var(--vx-radius-md)] border border-[var(--vx-border)] bg-[var(--vx-bg)] p-2">
      <svg
        width={layout.width}
        height={layout.height}
        role="img"
        aria-label="Recursion and function call tree"
      >
        <g transform="translate(20, 28)">
          {layout.laidOut.links().map((link, idx) => (
            <path
              key={idx}
              fill="none"
              stroke="var(--vx-border-strong)"
              strokeWidth={1.5}
              d={`M${link.source.x},${link.source.y} C${link.source.x},${(link.source.y + link.target.y) / 2} ${link.target.x},${(link.source.y + link.target.y) / 2} ${link.target.x},${link.target.y}`}
            />
          ))}
          {layout.laidOut.descendants().map((node) => {
            const fill =
              node.data.status === 'active'
                ? 'var(--vx-violet)'
                : node.data.status === 'error'
                  ? 'var(--vx-red)'
                  : 'var(--vx-surface-2)';
            const stroke =
              node.data.status === 'active'
                ? 'var(--vx-cyan)'
                : 'var(--vx-border-strong)';
            return (
              <g key={node.data.id} transform={`translate(${node.x},${node.y})`}>
                <rect
                  x={-52}
                  y={-14}
                  width={104}
                  height={28}
                  rx={6}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.5}
                />
                <text
                  textAnchor="middle"
                  dy="0.32em"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fill={node.data.status === 'active' ? '#ffffff' : 'var(--vx-text)'}
                >
                  {node.data.label.slice(0, 15)}
                </text>
                {node.data.returnText && (
                  <text
                    textAnchor="middle"
                    y={24}
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    fill="var(--vx-green)"
                  >
                    → {node.data.returnText.slice(0, 14)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export function ControlFlowAndComplexityView({
  cfgNodes,
  state,
  theoreticalTime,
  theoreticalSpace,
}: {
  cfgNodes: ControlFlowNode[];
  state: VisualizerFrameState;
  theoreticalTime?: string;
  theoreticalSpace?: string;
}) {
  return (
    <div className="space-y-4">
      <Panel className="p-3 space-y-2">
        <div className="text-xs font-semibold text-[var(--vx-text)]">
          Measured Execution Statistics (Observed)
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="p-2 rounded bg-[var(--vx-surface-2)]">
            <div className="text-[10px] text-[var(--vx-text-subtle)]">Steps Executed</div>
            <div className="text-[var(--vx-cyan)] font-semibold">{state.metrics.steps}</div>
          </div>
          <div className="p-2 rounded bg-[var(--vx-surface-2)]">
            <div className="text-[10px] text-[var(--vx-text-subtle)]">Function Calls</div>
            <div className="text-[var(--vx-violet)] font-semibold">{state.metrics.functionCalls}</div>
          </div>
          <div className="p-2 rounded bg-[var(--vx-surface-2)]">
            <div className="text-[10px] text-[var(--vx-text-subtle)]">Variable Writes</div>
            <div className="text-[var(--vx-amber)] font-semibold">{state.metrics.variableWrites}</div>
          </div>
          <div className="p-2 rounded bg-[var(--vx-surface-2)]">
            <div className="text-[10px] text-[var(--vx-text-subtle)]">Peak Stack Depth</div>
            <div className="text-[var(--vx-green)] font-semibold">{state.metrics.maxStackDepth}</div>
          </div>
        </div>
        {(theoreticalTime || theoreticalSpace) && (
          <div className="pt-2 border-t border-[var(--vx-border)] text-[11px] text-[var(--vx-text-muted)]">
            Theoretical Complexity: Time <code>{theoreticalTime ?? 'N/A'}</code> • Space{' '}
            <code>{theoreticalSpace ?? 'N/A'}</code>
          </div>
        )}
      </Panel>

      <Panel className="p-3 space-y-2">
        <div className="text-xs font-semibold text-[var(--vx-text)]">Control Flow Outline</div>
        {cfgNodes.length === 0 ? (
          <p className="text-xs text-[var(--vx-text-subtle)] m-0">
            No branches or loops detected in source.
          </p>
        ) : (
          <div className="space-y-1">
            {cfgNodes.map((n) => {
              const isCurrent = n.line === state.activeLine;
              return (
                <div
                  key={n.id}
                  className={`px-2 py-1 rounded text-[11px] font-mono flex items-center justify-between gap-2 ${
                    isCurrent
                      ? 'bg-violet-500/20 border border-[var(--vx-violet)] text-[var(--vx-text)]'
                      : 'bg-[var(--vx-bg)] text-[var(--vx-text-muted)]'
                  }`}
                >
                  <span className="truncate">{n.label}</span>
                  <span className="text-[10px] shrink-0">L{n.line}</span>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
