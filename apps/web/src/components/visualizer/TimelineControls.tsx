import React from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';

export function TimelineControls({
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  onStepChange,
  onTogglePlay,
  onRestart,
  onSpeedChange,
}: {
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  onStepChange: (nextStep: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSpeedChange: (speed: number) => void;
}) {
  const maxStep = Math.max(0, totalSteps - 1);

  return (
    <div className="flex flex-wrap items-center gap-3 p-3 rounded-[var(--vx-radius-md)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)]">
      <div className="flex items-center gap-1" role="group" aria-label="Trace playback controls">
        <Button size="sm" variant="ghost" onClick={onRestart} aria-label="Restart trace">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={stepIndex <= 0}
          onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
          aria-label="Previous step"
        >
          <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
        <Button size="sm" variant="primary" onClick={onTogglePlay} disabled={totalSteps <= 1}>
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Play</span>
            </>
          )}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={stepIndex >= maxStep}
          onClick={() => onStepChange(Math.min(maxStep, stepIndex + 1))}
          aria-label="Next step"
        >
          <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>

      <label className="flex items-center gap-2 flex-1 min-w-44 text-xs text-[var(--vx-text-muted)]">
        <span className="sr-only">Timeline step</span>
        <input
          type="range"
          aria-label="Execution timeline scrubber"
          min={0}
          max={maxStep}
          value={stepIndex}
          onChange={(e) => onStepChange(Number(e.target.value))}
          className="w-full"
        />
        <span className="font-mono text-[var(--vx-text)] whitespace-nowrap">
          {totalSteps === 0 ? '0 / 0' : `${stepIndex + 1} / ${totalSteps}`}
        </span>
      </label>

      <label className="inline-flex items-center gap-1.5 text-xs text-[var(--vx-text-muted)]">
        <span>Speed</span>
        <select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="bg-[var(--vx-surface-1)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2 py-1 text-xs"
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
          <option value={4}>4x</option>
        </select>
      </label>
    </div>
  );
}
