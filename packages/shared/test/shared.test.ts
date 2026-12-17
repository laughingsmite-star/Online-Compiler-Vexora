import { describe, expect, it } from 'vitest';
import {
  ALL_LANGUAGES,
  buildContentDraftTemplate,
  buildContributionCalendar,
  calculateEloUpdate,
  calculateLevelFromXp,
  computeStreakUpdate,
  detectLanguageFromFilename,
  getLocalDateInTimezone,
  LEARNING_PATH_CATALOG,
  normalizeJudgeOutput,
  sanitizeArchivePath,
  STARTER_PROBLEMS_REFERENCE,
  truncateOutputText,
  validateExecutionRequest,
  validateExecutionTrace,
} from '../src/index.js';

describe('LANGUAGE_REGISTRY', () => {
  it('registers all 11 required programming languages', () => {
    const ids = ALL_LANGUAGES.map((l) => l.id).sort();
    expect(ids).toEqual([
      'c',
      'cpp',
      'css',
      'html',
      'java',
      'javascript',
      'kotlin',
      'python',
      'sql',
      'swift',
      'typescript',
    ]);
  });

  it('detects languages from file extensions', () => {
    expect(detectLanguageFromFilename('app/main.py')).toBe('python');
    expect(detectLanguageFromFilename('Main.java')).toBe('java');
    expect(detectLanguageFromFilename('styles.css')).toBe('css');
    expect(detectLanguageFromFilename('query.sql')).toBe('sql');
    expect(detectLanguageFromFilename('hello.kt')).toBe('kotlin');
    expect(detectLanguageFromFilename('hello.swift')).toBe('swift');
  });

  it('marks unconfigured native/future runtimes honestly as execute=false', () => {
    const c = ALL_LANGUAGES.find((l) => l.id === 'c');
    const kotlin = ALL_LANGUAGES.find((l) => l.id === 'kotlin');
    const swift = ALL_LANGUAGES.find((l) => l.id === 'swift');
    expect(c?.capabilities.execute).toBe(false);
    expect(kotlin?.capabilities.execute).toBe(false);
    expect(swift?.capabilities.execute).toBe(false);
  });
});

describe('sanitizeArchivePath', () => {
  it('normalizes valid relative paths', () => {
    expect(sanitizeArchivePath('src\\utils\\sort.py')).toBe('src/utils/sort.py');
    expect(sanitizeArchivePath('./main.ts')).toBe('main.ts');
  });

  it('rejects directory traversal and absolute paths', () => {
    expect(() => sanitizeArchivePath('../secret.txt')).toThrow();
    expect(() => sanitizeArchivePath('a/../../b.py')).toThrow();
    expect(() => sanitizeArchivePath('/etc/passwd')).toThrow();
    expect(() => sanitizeArchivePath('C:\\Windows\\system32')).toThrow();
    expect(() => sanitizeArchivePath('bad\0file.py')).toThrow();
  });
});

describe('validateExecutionTrace', () => {
  it('accepts a valid normalized trace', () => {
    const res = validateExecutionTrace({
      version: '1.0',
      executionId: 'exec-1',
      language: 'python',
      entryFile: 'main.py',
      metadata: {
        runtimeName: 'pyodide',
        runtimeVersion: '0.26',
        durationMs: 12,
        totalEvents: 2,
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
      events: [
        { id: 0, type: 'program_start', file: 'main.py', line: 1, data: {} },
        { id: 1, type: 'program_end', file: 'main.py', line: 1, data: {} },
      ],
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects non-contiguous event IDs', () => {
    const res = validateExecutionTrace({
      version: '1.0',
      executionId: 'exec-2',
      language: 'python',
      entryFile: 'main.py',
      coverage: {
        lineExecution: true,
        variables: false,
        callStack: false,
        heapModel: 'none',
        pointers: false,
        recursion: false,
        limitations: [],
      },
      events: [
        { id: 0, type: 'program_start', file: 'main.py', line: 1, data: {} },
        { id: 2, type: 'program_end', file: 'main.py', line: 1, data: {} },
      ],
    });
    expect(res.valid).toBe(false);
  });
});

describe('validateExecutionRequest & truncateOutputText', () => {
  it('validates well-formed execution payloads and rejects oversized or empty payloads', () => {
    expect(
      validateExecutionRequest({
        executionId: 'e1',
        language: 'python',
        entryFile: 'main.py',
        files: [{ path: 'main.py', content: 'print(1)' }],
        stdin: '',
        mode: 'run',
      }).valid
    ).toBe(true);

    expect(
      validateExecutionRequest({
        executionId: 'e2',
        language: 'unknown',
        entryFile: 'main.py',
        files: [],
        stdin: '',
      }).valid
    ).toBe(false);
  });

  it('truncates long output cleanly', () => {
    const out = truncateOutputText('a'.repeat(100), 20);
    expect(out.truncated).toBe(true);
    expect(out.text).toContain('output truncated at 20 bytes');
  });
});

describe('Streaks, Contribution Heatmap, XP & Elo', () => {
  it('computes timezone-aware calendar dates and streak freeze mechanics', () => {
    // 2026-06-01T20:00:00Z is 2026-06-02 in Asia/Kolkata (+05:30)
    const ts = Date.parse('2026-06-01T20:00:00Z');
    expect(getLocalDateInTimezone(ts, 'UTC')).toBe('2026-06-01');
    expect(getLocalDateInTimezone(ts, 'Asia/Kolkata')).toBe('2026-06-02');

    let streak = {
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null as string | null,
      timezone: 'UTC',
      freezeTokens: 1,
    };
    streak = computeStreakUpdate(streak, '2026-06-01');
    expect(streak.currentStreak).toBe(1);
    streak = computeStreakUpdate(streak, '2026-06-01'); // Same day idempotent
    expect(streak.currentStreak).toBe(1);
    streak = computeStreakUpdate(streak, '2026-06-02');
    expect(streak.currentStreak).toBe(2);
    // Skip 2026-06-03 (gap=2), consumes 1 freeze token
    streak = computeStreakUpdate(streak, '2026-06-04');
    expect(streak.currentStreak).toBe(3);
    expect(streak.freezeTokens).toBe(0);
    // Skip 2 days without freeze token -> resets to 1, longestStreak remains 3
    streak = computeStreakUpdate(streak, '2026-06-07');
    expect(streak.currentStreak).toBe(1);
    expect(streak.longestStreak).toBe(3);
  });

  it('builds annual contribution calendar and calculates XP levels & Elo deltas', () => {
    const cal = buildContributionCalendar(
      [
        { date: '2026-01-05', category: 'submission', points: 6 },
        { date: '2026-01-05', category: 'visualization', points: 4 },
        { date: '2026-02-10', category: 'lesson', points: 2 },
      ],
      2026,
      '2026-01-10'
    );
    expect(cal.days.length).toBe(365);
    expect(cal.totalContributions).toBe(12);
    expect(cal.activeDays).toBe(2);
    expect(cal.personalBestDay).toEqual({ date: '2026-01-05', count: 10 });
    expect(cal.weeklyTotal).toBe(10);

    expect(calculateLevelFromXp(0).level).toBe(1);
    expect(calculateLevelFromXp(200).level).toBe(3);

    const elo = calculateEloUpdate({ ratingA: 1200, ratingB: 1400, scoreA: 1 });
    expect(elo.deltaA).toBeGreaterThan(0);
    expect(elo.deltaB).toBeLessThan(0);
  });
});

describe('Competitive Judge Helpers & Reference Problems', () => {
  it('normalizes trailing spaces and CRLF line endings identically', () => {
    expect(normalizeJudgeOutput('1 2  \r\n3 4 \n\n')).toBe('1 2\n3 4');
    expect(normalizeJudgeOutput('  \n42\r\n')).toBe('42');
  });

  it('ships valid starter problems with public sample cases and starter templates', () => {
    expect(STARTER_PROBLEMS_REFERENCE.length).toBeGreaterThanOrEqual(3);
    for (const prob of STARTER_PROBLEMS_REFERENCE) {
      expect(prob.slug.length).toBeGreaterThan(2);
      expect(prob.examples.length).toBeGreaterThan(0);
      expect(prob.supportedLanguages.length).toBeGreaterThan(0);
    }
  });
});

describe('Phase 8 Learning Paths & Owner Content Drafter', () => {
  it('ships valid runnable learning lessons and owner-approval-marked draft templates', () => {
    expect(LEARNING_PATH_CATALOG.length).toBeGreaterThanOrEqual(3);
    for (const path of LEARNING_PATH_CATALOG) {
      expect(path.lessons.length).toBeGreaterThan(0);
      for (const lesson of path.lessons) {
        expect(lesson.starterCode.length).toBeGreaterThan(10);
      }
    }
    const draft = buildContentDraftTemplate({
      kind: 'coding_tip',
      topic: 'Recursion Frames',
      targetRoute: '/visualizer',
    });
    expect(draft).toContain('Owner Approval Required');
    expect(draft).toContain('Recursion Frames');
  });
});
