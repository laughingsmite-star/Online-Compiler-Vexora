import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Eye, Play } from 'lucide-react';
import {
  getLanguageDefinition,
  LEARNING_PATH_CATALOG,
  type LearningPathDefinition,
  type LessonDefinition,
} from '@vexora/shared';
import { useAuth } from '@/context/AuthContext';
import { executeCode, HAS_CONFIGURED_API } from '@/lib/execution/executionManager';
import { recordGuestContribution } from '@/lib/guestActivity';
import { trackAnalyticsEvent } from '@/lib/analytics';
import { loadWorkspace, saveWorkspace } from '@/lib/workspaceStore';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

const COMPLETED_LESSONS_KEY = 'vexora.completed_lessons.v1';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function loadCompletedLessonIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPLETED_LESSONS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function LearnPage() {
  const { pathSlug } = useParams();
  const navigate = useNavigate();
  const { session } = useAuth();

  const activePath: LearningPathDefinition = useMemo(
    () => LEARNING_PATH_CATALOG.find((p) => p.slug === pathSlug) ?? LEARNING_PATH_CATALOG[0]!,
    [pathSlug]
  );

  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    () => activePath.lessons[0]?.id ?? ''
  );
  const activeLesson: LessonDefinition = useMemo(
    () => activePath.lessons.find((l) => l.id === selectedLessonId) ?? activePath.lessons[0]!,
    [activePath, selectedLessonId]
  );

  const [code, setCode] = useState<string>(activeLesson.starterCode);
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedLessonIds());
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const selectPath = (path: LearningPathDefinition) => {
    const first = path.lessons[0]!;
    setSelectedLessonId(first.id);
    setCode(first.starterCode);
    setOutput('');
    setErrorMsg('');
    navigate(`/learn/${path.slug}`);
  };

  const selectLesson = (lesson: LessonDefinition) => {
    setSelectedLessonId(lesson.id);
    setCode(lesson.starterCode);
    setOutput('');
    setErrorMsg('');
  };

  const handleRunLesson = async () => {
    setRunning(true);
    setErrorMsg('');
    const langDef = getLanguageDefinition(activeLesson.language);
    const filename = `lesson${langDef.extension || '.txt'}`;
    const res = await executeCode({
      executionId: `learn-${Date.now()}`,
      language: activeLesson.language,
      entryFile: filename,
      files: [{ path: filename, content: code }],
      stdin: '',
      mode: 'run',
    });
    setRunning(false);

    if (res.status === 'ok') {
      const stdout = res.stdout.trim();
      setOutput(stdout || '(executed with empty output)');
      const matchesExpected =
        !activeLesson.expectedOutputContains || stdout.includes(activeLesson.expectedOutputContains);

      if (matchesExpected && !completedIds.includes(activeLesson.id)) {
        const next = [...completedIds, activeLesson.id];
        setCompletedIds(next);
        window.localStorage.setItem(COMPLETED_LESSONS_KEY, JSON.stringify(next));
        recordGuestContribution('lesson', activeLesson.id);
        void trackAnalyticsEvent(
          'lesson_completed',
          `/learn/${activePath.slug}`,
          { lessonId: activeLesson.id },
          session?.access_token
        );
        if (session?.access_token && HAS_CONFIGURED_API) {
          void fetch(`${API_BASE}/api/contributions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              category: 'lesson',
              sourceRef: activeLesson.id,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            }),
          });
        }
      }
    } else {
      setOutput('');
      setErrorMsg(res.stderr || res.unavailableReason || 'Execution failed.');
    }
  };

  const handleOpenInPlayground = async () => {
    const langDef = getLanguageDefinition(activeLesson.language);
    const path = `src/${activeLesson.slug}${langDef.extension || '.txt'}`;
    const ws = await loadWorkspace();
    const existing = ws.nodes.filter((n) => n.path !== path);
    existing.push({
      id: `lesson-${Date.now()}`,
      path,
      name: `${activeLesson.slug}${langDef.extension || '.txt'}`,
      kind: 'file',
      language: activeLesson.language,
      content: code,
      updatedAt: Date.now(),
    });
    await saveWorkspace({
      ...ws,
      nodes: existing,
      openTabPaths: Array.from(new Set([...ws.openTabPaths, path])),
      activeFilePath: path,
    });
    navigate('/playground');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title={`Learn: ${activePath.title} — VEXORA`}
        description={activePath.description}
        canonicalPath={`/learn/${activePath.slug}`}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: activePath.title,
          description: activePath.description,
          provider: { '@type': 'Organization', name: 'VEXORA' },
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="cyan">Interactive Learning Paths</Badge>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Structured Programming Paths
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Execute lessons directly in browser WebAssembly runtimes or jump into the Code Visualizer.
          </p>
        </div>
        <div className="text-xs font-mono text-[var(--vx-text-muted)]">
          Completed: <strong className="text-[var(--vx-green)]">{completedIds.length}</strong> lessons
        </div>
      </div>

      {/* Path Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {LEARNING_PATH_CATALOG.map((path) => {
          const isCurrent = path.slug === activePath.slug;
          const doneCount = path.lessons.filter((l) => completedIds.includes(l.id)).length;
          return (
            <button
              key={path.slug}
              type="button"
              onClick={() => selectPath(path)}
              className={`text-left p-5 rounded-[var(--vx-radius-md)] border transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[var(--vx-surface-2)] border-[var(--vx-violet)]'
                  : 'bg-[var(--vx-surface-1)] border-[var(--vx-border)] hover:border-[var(--vx-border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <BookOpen className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
                <Badge tone="neutral">{path.level}</Badge>
              </div>
              <div className="text-base font-semibold text-[var(--vx-text)] mb-1">{path.title}</div>
              <p className="text-xs text-[var(--vx-text-muted)] m-0 mb-2">{path.description}</p>
              <div className="text-[11px] font-mono text-[var(--vx-text-dim)]">
                {doneCount}/{path.lessons.length} completed · {path.language}
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Lesson Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-4 p-5 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)]">
            Lessons in {activePath.title}
          </div>
          <div className="space-y-2">
            {activePath.lessons.map((lesson) => {
              const selected = lesson.id === activeLesson.id;
              const isDone = completedIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => selectLesson(lesson)}
                  className={`w-full text-left px-3 py-2.5 rounded-[var(--vx-radius-sm)] border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-[var(--vx-violet)]/15 border-[var(--vx-violet)] text-[var(--vx-text)]'
                      : 'bg-[var(--vx-surface-2)] border-[var(--vx-border)] text-[var(--vx-text-muted)]'
                  }`}
                >
                  <span className="font-medium">{lesson.title}</span>
                  {isDone && <CheckCircle2 className="w-4 h-4 text-[var(--vx-green)] shrink-0" aria-label="Completed" />}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--vx-border)] space-y-2 text-xs">
            <h2 className="text-sm font-semibold m-0">{activeLesson.title}</h2>
            <p className="text-[var(--vx-text-muted)] m-0 leading-relaxed">{activeLesson.explanation}</p>
            <div className="p-2.5 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)] text-[11px]">
              <strong className="text-[var(--vx-cyan)]">Exercise:</strong>{' '}
              <span className="text-[var(--vx-text-muted)]">{activeLesson.exercisePrompt}</span>
            </div>
          </div>
        </Panel>

        <Panel className="lg:col-span-8 flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex flex-wrap items-center justify-between gap-2">
            <Badge tone="neutral">{activeLesson.language}</Badge>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" disabled={running} onClick={() => void handleRunLesson()}>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{running ? 'Running…' : 'Run Exercise'}</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleOpenInPlayground()}>
                Open in IDE
              </Button>
              <Link
                to="/visualizer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--vx-radius-sm)] border border-[var(--vx-border)] text-xs text-[var(--vx-text)] no-underline hover:bg-[var(--vx-surface-3)]"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visualizer</span>
              </Link>
            </div>
          </div>

          <label className="sr-only" htmlFor="lesson-code-editor">
            Lesson Code Editor
          </label>
          <textarea
            id="lesson-code-editor"
            rows={11}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full p-4 font-mono text-xs bg-[var(--vx-bg)] text-[var(--vx-text)] border-0 focus:outline-none resize-y"
            spellCheck={false}
          />

          <div className="p-4 border-t border-[var(--vx-border)] bg-[var(--vx-surface-2)] text-xs font-mono space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--vx-text-subtle)] font-sans font-semibold">
              Execution Output
            </div>
            {errorMsg ? (
              <pre className="m-0 text-[var(--vx-red)] whitespace-pre-wrap">{errorMsg}</pre>
            ) : output ? (
              <pre className="m-0 text-[var(--vx-green)] whitespace-pre-wrap">{output}</pre>
            ) : (
              <div className="text-[var(--vx-text-muted)] font-sans">
                Click &quot;Run Exercise&quot; to execute this code in your browser sandbox.
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
