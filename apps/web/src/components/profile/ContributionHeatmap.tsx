import React, { useMemo, useState } from 'react';
import { Award, Flame, Snowflake } from 'lucide-react';
import {
  buildContributionCalendar,
  type ContributionRecord,
  type HeatmapDay,
  type StreakState,
} from '@vexora/shared';
import { Badge, Panel } from '@/components/ui/Primitives';

const LEVEL_CLASSES: Record<HeatmapDay['level'], string> = {
  0: 'bg-[var(--vx-surface-2)] border border-[var(--vx-border)]/40',
  1: 'bg-emerald-900/65 border border-emerald-700/40',
  2: 'bg-emerald-700/80 border border-emerald-500/40',
  3: 'bg-emerald-500/90 border border-emerald-400/50',
  4: 'bg-emerald-400 border border-emerald-200/70',
};

export function ContributionHeatmap({
  records,
  streak,
  title = 'Contribution Activity',
  subtitle,
}: {
  records: ContributionRecord[];
  streak: StreakState;
  title?: string;
  subtitle?: string;
}) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null);

  const summary = useMemo(
    () => buildContributionCalendar(records, selectedYear),
    [records, selectedYear]
  );

  // Organize days into Sunday-start columns for GitHub-like grid
  const weeks = useMemo(() => {
    const firstDow = new Date(`${selectedYear}-01-01T00:00:00Z`).getUTCDay();
    const padded: Array<HeatmapDay | null> = [
      ...Array.from({ length: firstDow }, () => null),
      ...summary.days,
    ];
    const cols: Array<Array<HeatmapDay | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [summary.days, selectedYear]);

  const years = [currentYear, currentYear - 1, currentYear - 2];

  return (
    <Panel className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--vx-text)] m-0">{title}</h2>
          {subtitle && (
            <p className="text-xs text-[var(--vx-text-muted)] m-0 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Streak: {streak.currentStreak}d</span>
          </Badge>
          <Badge tone="violet">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Best: {streak.longestStreak}d</span>
          </Badge>
          <Badge tone="cyan">
            <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Freeze: {streak.freezeTokens}</span>
          </Badge>

          <select
            aria-label="Contribution year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2.5 py-1 text-xs"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div
          className="inline-flex gap-1"
          role="grid"
          aria-label={`Contribution heatmap for ${selectedYear}`}
        >
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1" role="row">
              {week.map((day, dIdx) =>
                day ? (
                  <button
                    key={day.date}
                    type="button"
                    role="gridcell"
                    aria-label={`${day.date}: ${day.count} contribution points`}
                    onMouseEnter={() => setHoveredDay(day)}
                    onFocus={() => setHoveredDay(day)}
                    className={`w-3 h-3 rounded-[2px] p-0 cursor-pointer ${LEVEL_CLASSES[day.level]}`}
                  />
                ) : (
                  <span key={`empty-${wIdx}-${dIdx}`} className="w-3 h-3" aria-hidden="true" />
                )
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stats & Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--vx-border)] text-xs text-[var(--vx-text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <strong className="text-[var(--vx-text)]">{summary.totalContributions}</strong> points in{' '}
            {selectedYear}
          </span>
          <span>
            <strong className="text-[var(--vx-text)]">{summary.activeDays}</strong> active days
          </span>
          {summary.personalBestDay && (
            <span>
              Record: <strong className="text-[var(--vx-text)]">{summary.personalBestDay.count}</strong>{' '}
              ({summary.personalBestDay.date})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span key={lvl} className={`w-3 h-3 rounded-[2px] ${LEVEL_CLASSES[lvl]}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      {hoveredDay && (
        <div className="text-xs text-[var(--vx-text-muted)] font-mono bg-[var(--vx-surface-2)] px-3 py-1.5 rounded-[var(--vx-radius-sm)]">
          {hoveredDay.date}: {hoveredDay.count} pts
          {Object.keys(hoveredDay.byCategory).length > 0 && (
            <span>
              {' '}
              (
              {Object.entries(hoveredDay.byCategory)
                .map(([cat, pts]) => `${cat}: ${pts}`)
                .join(', ')}
              )
            </span>
          )}
        </div>
      )}
    </Panel>
  );
}
