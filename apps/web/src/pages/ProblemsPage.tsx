import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { CheckCircle2, ChevronDown, Code2, Play, Search, Send, XCircle } from 'lucide-react';
import {
  ALL_LANGUAGES,
  getLanguageDefinition,
  normalizeJudgeOutput,
  PROBLEM_CATEGORIES,
  STARTER_PROBLEMS_REFERENCE,
  type JudgeResponse,
  type LanguageId,
  type ProblemDifficulty,
  type PublicProblem,
} from '@vexora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { executeCode, HAS_CONFIGURED_API } from '@/lib/execution/executionManager';
import { configureMonacoLocal } from '@/lib/monacoSetup';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

configureMonacoLocal();

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function ProblemsPage() {
  const [problems, setProblems] = useState<PublicProblem[]>(
    isSupabaseConfigured ? [] : STARTER_PROBLEMS_REFERENCE
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let active = true;
    supabase
      .from('problems')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (!active) return;
        if (data && data.length > 0) {
          setProblems(
            data.map((r) => ({
              id: String(r.id),
              slug: String(r.slug),
              title: String(r.title),
              description: String(r.description),
              difficulty: r.difficulty as ProblemDifficulty,
              tags: (r.tags as string[]) ?? [],
              constraints: String(r.constraints ?? ''),
              examples: (r.examples as PublicProblem['examples']) ?? [],
              inputFormat: String(r.input_format ?? ''),
              outputFormat: String(r.output_format ?? ''),
              supportedLanguages: (r.supported_languages as LanguageId[]) ?? ['python', 'javascript'],
              editorial: String(r.editorial ?? ''),
              hints: (r.hints as string[]) ?? [],
              timeLimitMs: Number(r.time_limit_ms ?? 2000),
              memoryLimitMb: Number(r.memory_limit_mb ?? 128),
            }))
          );
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return problems.filter((p) => {
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      if (categoryFilter !== 'all' && !p.tags.includes(categoryFilter)) return false;
      if (query.trim() && !p.title.toLowerCase().includes(query.trim().toLowerCase())) return false;
      return true;
    });
  }, [problems, difficultyFilter, categoryFilter, query]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Problem Library — VEXORA"
        description="Practice competitive programming problems with local sample testing and server-side hidden test case judging."
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone={isSupabaseConfigured ? 'green' : 'cyan'}>
            {isSupabaseConfigured
              ? 'Server Judge Problem Library'
              : 'Reference Problem Library (Local Sample Mode)'}
          </Badge>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Programming Problem Library
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Solve algorithmic challenges, run sample cases in-browser, and submit for server-verified
            hidden test case judging.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Panel className="p-4 flex flex-wrap items-center gap-3">
        <label className="relative flex-1 min-w-52">
          <span className="sr-only">Search problems</span>
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--vx-text-subtle)]"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search problems..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
          />
        </label>

        <select
          aria-label="Filter by difficulty"
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
          <option value="expert">Expert</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
        >
          <option value="all">All Categories</option>
          {PROBLEM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </Panel>

      {loading ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading problems...</Panel>
      ) : filtered.length === 0 ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">
          No problems match the current filters.
        </Panel>
      ) : (
        <div className="space-y-3">
          {filtered.map((problem) => (
            <Panel
              key={problem.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:border-[var(--vx-border-strong)] transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link
                    to={`/problems/${problem.slug}`}
                    className="text-base font-semibold text-[var(--vx-text)] hover:text-[var(--vx-cyan)] no-underline"
                  >
                    {problem.title}
                  </Link>
                  <Badge
                    tone={
                      problem.difficulty === 'beginner' || problem.difficulty === 'easy'
                        ? 'green'
                        : problem.difficulty === 'medium'
                          ? 'amber'
                          : 'red'
                    }
                  >
                    {problem.difficulty}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {problem.tags.map((t) => (
                    <Badge key={t} tone="neutral">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
              <Link
                to={`/problems/${problem.slug}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white text-xs font-semibold no-underline hover:brightness-110"
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Solve</span>
              </Link>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

const STARTER_BY_LANG: Partial<Record<LanguageId, string>> = {
  javascript: `// Read stdin lines via input() or readline()\nconst n = Number(input());\nconsole.log(n);`,
  typescript: `const line = input();\nconsole.log(line);`,
  python: `import sys\ndata = sys.stdin.read().strip().splitlines()\nprint(data[0] if data else "")`,
};

export function ProblemDetailPage() {
  const { slug } = useParams();
  const { resolvedTheme } = useTheme();
  const { session } = useAuth();

  const [problem, setProblem] = useState<PublicProblem | null>(() => {
    return STARTER_PROBLEMS_REFERENCE.find((p) => p.slug === slug) ?? null;
  });
  const [language, setLanguage] = useState<LanguageId>('javascript');
  const [code, setCode] = useState<string>(STARTER_BY_LANG.javascript ?? '');
  const [showEditorial, setShowEditorial] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [runningSamples, setRunningSamples] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sampleResults, setSampleResults] = useState<
    Array<{ passed: boolean; expected: string; actual: string; error?: string }>
  >([]);
  const [judgeResult, setJudgeResult] = useState<JudgeResponse | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !slug) return;
    supabase
      .from('problems')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setProblem({
            id: String(data.id),
            slug: String(data.slug),
            title: String(data.title),
            description: String(data.description),
            difficulty: data.difficulty as ProblemDifficulty,
            tags: (data.tags as string[]) ?? [],
            constraints: String(data.constraints ?? ''),
            examples: (data.examples as PublicProblem['examples']) ?? [],
            inputFormat: String(data.input_format ?? ''),
            outputFormat: String(data.output_format ?? ''),
            supportedLanguages: (data.supported_languages as LanguageId[]) ?? ['python', 'javascript'],
            editorial: String(data.editorial ?? ''),
            hints: (data.hints as string[]) ?? [],
            timeLimitMs: Number(data.time_limit_ms ?? 2000),
            memoryLimitMb: Number(data.memory_limit_mb ?? 128),
          });
        }
      });
  }, [slug]);

  if (!problem) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <Panel className="p-8 text-center space-y-3">
          <h1 className="text-xl font-bold m-0">Problem Not Found</h1>
          <Link to="/problems" className="text-sm text-[var(--vx-cyan)] hover:underline no-underline">
            Return to Problem Library →
          </Link>
        </Panel>
      </div>
    );
  }

  const langDef = getLanguageDefinition(language);

  async function handleRunSamples() {
    if (!problem) return;
    setRunningSamples(true);
    setSampleResults([]);
    const results: Array<{ passed: boolean; expected: string; actual: string; error?: string }> = [];

    for (const ex of problem.examples) {
      const entryFile = `solution${langDef.extension}`;
      const exec = await executeCode({
        executionId: `sample-${Date.now()}`,
        language,
        entryFile,
        files: [{ path: entryFile, content: code }],
        stdin: ex.input,
        mode: 'run',
        limits: { timeoutMs: problem.timeLimitMs },
      });

      if (exec.status !== 'ok') {
        results.push({
          passed: false,
          expected: ex.output,
          actual: exec.stdout,
          error: exec.compileOutput || exec.stderr || exec.unavailableReason || exec.status,
        });
      } else {
        const normActual = normalizeJudgeOutput(exec.stdout);
        const normExpected = normalizeJudgeOutput(ex.output);
        results.push({
          passed: normActual === normExpected,
          expected: normExpected,
          actual: normActual,
        });
      }
    }

    setSampleResults(results);
    setRunningSamples(false);
  }

  async function handleServerSubmit() {
    if (!problem) return;
    if (!HAS_CONFIGURED_API || !session?.access_token) {
      setJudgeResult({
        verdict: 'unavailable',
        passedCount: 0,
        totalCount: 0,
        runtimeMs: 0,
        message: !session?.access_token
          ? 'Sign in with a VEXORA account to submit solutions for server-side judging.'
          : 'Server judge API (VITE_API_URL) is not configured in this environment.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/judge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          problemId: problem.id,
          language,
          sourceCode: code,
        }),
      });
      const data = (await res.json()) as JudgeResponse;
      setJudgeResult(data);
    } catch (err) {
      setJudgeResult({
        verdict: 'unavailable',
        passedCount: 0,
        totalCount: 0,
        runtimeMs: 0,
        message: err instanceof Error ? err.message : 'Judge request failed.',
      });
    }
    setSubmitting(false);
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
      <PageMeta title={`${problem.title} — VEXORA`} description={problem.description} />

      {/* Left: Problem Statement */}
      <Panel className="lg:col-span-5 p-5 space-y-4 overflow-y-auto max-h-[82vh]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="text-xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
            {problem.title}
          </h1>
          <Badge tone="cyan">{problem.difficulty}</Badge>
        </div>

        <p className="text-sm text-[var(--vx-text-muted)] leading-relaxed m-0">
          {problem.description}
        </p>

        <div className="space-y-2 text-xs">
          <div>
            <strong className="text-[var(--vx-text)]">Input Format:</strong>{' '}
            <span className="text-[var(--vx-text-muted)]">{problem.inputFormat}</span>
          </div>
          <div>
            <strong className="text-[var(--vx-text)]">Output Format:</strong>{' '}
            <span className="text-[var(--vx-text-muted)]">{problem.outputFormat}</span>
          </div>
          <div>
            <strong className="text-[var(--vx-text)]">Constraints:</strong>{' '}
            <code className="text-[var(--vx-cyan)]">{problem.constraints}</code>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)] m-0">
            Sample Examples
          </h2>
          {problem.examples.map((ex, idx) => (
            <div
              key={idx}
              className="p-3 rounded-[var(--vx-radius-sm)] bg-[var(--vx-bg)] border border-[var(--vx-border)] font-mono text-xs space-y-1.5"
            >
              <div>
                <span className="text-[var(--vx-text-subtle)]">Input:</span>
                <pre className="m-0 text-[var(--vx-text)]">{ex.input}</pre>
              </div>
              <div>
                <span className="text-[var(--vx-text-subtle)]">Output:</span>
                <pre className="m-0 text-[var(--vx-green)]">{ex.output}</pre>
              </div>
              {ex.explanation && (
                <div className="font-sans text-[11px] text-[var(--vx-text-muted)]">
                  {ex.explanation}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-2 border-t border-[var(--vx-border)]">
          <button
            type="button"
            aria-expanded={showHint}
            onClick={() => setShowHint((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-[var(--vx-text)] bg-transparent border-0 cursor-pointer py-1"
          >
            <span>Hints ({problem.hints.length})</span>
            <ChevronDown className={`w-3.5 h-3.5 ${showHint ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {showHint && (
            <ul className="text-xs text-[var(--vx-text-muted)] pl-4 m-0 space-y-1">
              {problem.hints.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}

          <button
            type="button"
            aria-expanded={showEditorial}
            onClick={() => setShowEditorial((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-[var(--vx-text)] bg-transparent border-0 cursor-pointer py-1"
          >
            <span>Editorial</span>
            <ChevronDown className={`w-3.5 h-3.5 ${showEditorial ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {showEditorial && (
            <p className="text-xs text-[var(--vx-text-muted)] m-0 leading-relaxed">
              {problem.editorial}
            </p>
          )}
        </div>
      </Panel>

      {/* Right: Monaco Solver & Sample/Judge Results */}
      <Panel className="lg:col-span-7 flex flex-col overflow-hidden min-h-[70vh]">
        <div className="px-4 py-2.5 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Solution language"
            value={language}
            onChange={(e) => {
              const next = e.target.value as LanguageId;
              setLanguage(next);
              setCode(STARTER_BY_LANG[next] ?? getLanguageDefinition(next).starterTemplate);
            }}
            className="bg-[var(--vx-surface-1)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2.5 py-1 text-xs"
          >
            {ALL_LANGUAGES.filter((l) => problem.supportedLanguages.includes(l.id)).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={!langDef.capabilities.execute || runningSamples}
              onClick={() => void handleRunSamples()}
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{runningSamples ? 'Running Samples...' : 'Run Samples (Local)'}</span>
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={submitting}
              onClick={() => void handleServerSubmit()}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{submitting ? 'Judging...' : 'Submit (Server Judge)'}</span>
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-80">
          <Editor
            height="100%"
            language={langDef.monacoLanguage}
            value={code}
            theme={resolvedTheme === 'dark' ? 'vs-dark' : 'vs'}
            onChange={(v) => setCode(v ?? '')}
            options={{
              fontSize: 14,
              fontFamily: 'JetBrains Mono, monospace',
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
            }}
          />
        </div>

        {(sampleResults.length > 0 || judgeResult) && (
          <div className="p-4 border-t border-[var(--vx-border)] bg-[var(--vx-surface-2)] space-y-2 text-xs">
            {sampleResults.map((r, i) => (
              <div
                key={i}
                className="p-2.5 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)] flex items-start justify-between gap-3"
              >
                <div className="space-y-1 font-mono">
                  <div className="flex items-center gap-1.5 font-sans font-semibold">
                    {r.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--vx-green)]" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-[var(--vx-red)]" aria-hidden="true" />
                    )}
                    <span>
                      Sample #{i + 1}: {r.passed ? 'Passed (Local)' : 'Failed'}
                    </span>
                  </div>
                  {r.error ? (
                    <div className="text-[var(--vx-red)]">{r.error}</div>
                  ) : (
                    !r.passed && (
                      <div className="text-[var(--vx-text-muted)]">
                        Expected: <code>{r.expected}</code> • Got: <code>{r.actual}</code>
                      </div>
                    )
                  )}
                </div>
              </div>
            ))}

            {judgeResult && (
              <div className="p-3 rounded bg-[var(--vx-bg)] border border-[var(--vx-border-strong)] space-y-1">
                <div className="flex items-center justify-between">
                  <Badge
                    tone={
                      judgeResult.verdict === 'accepted'
                        ? 'green'
                        : judgeResult.verdict === 'unavailable'
                          ? 'amber'
                          : 'red'
                    }
                  >
                    Verdict: {judgeResult.verdict.toUpperCase()}
                  </Badge>
                  {judgeResult.totalCount > 0 && (
                    <span className="font-mono text-[var(--vx-text-muted)]">
                      {judgeResult.passedCount}/{judgeResult.totalCount} passed •{' '}
                      {judgeResult.runtimeMs} ms
                    </span>
                  )}
                </div>
                <div className="text-[var(--vx-text-muted)]">{judgeResult.message}</div>
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
