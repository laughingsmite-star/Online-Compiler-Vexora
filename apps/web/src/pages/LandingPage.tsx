import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  Cpu,
  Download,
  Eye,
  GitFork,
  GraduationCap,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { ALL_LANGUAGES } from '@vexora/shared';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { useTheme } from '@/context/ThemeContext';

interface PreviewStep {
  line: number;
  arr: number[];
  compare: [number, number] | null;
  sortedFrom: number;
  vars: Record<string, string>;
  note: string;
}

const PREVIEW_CODE = [
  'def bubble_sort(arr):',
  '    n = len(arr)',
  '    for i in range(n):',
  '        for j in range(0, n - i - 1):',
  '            if arr[j] > arr[j + 1]:',
  '                arr[j], arr[j + 1] = arr[j + 1], arr[j]',
  '    return arr',
];

const PREVIEW_STEPS: PreviewStep[] = [
  { line: 1, arr: [24, 11, 38, 16, 7], compare: null, sortedFrom: 5, vars: { n: '5', i: '-', j: '-' }, note: 'Enter bubble_sort([24, 11, 38, 16, 7])' },
  { line: 5, arr: [24, 11, 38, 16, 7], compare: [0, 1], sortedFrom: 5, vars: { n: '5', i: '0', j: '0' }, note: 'Compare arr[0]=24 > arr[1]=11 (True)' },
  { line: 6, arr: [11, 24, 38, 16, 7], compare: [0, 1], sortedFrom: 5, vars: { n: '5', i: '0', j: '0' }, note: 'Swap indices 0 and 1' },
  { line: 5, arr: [11, 24, 38, 16, 7], compare: [1, 2], sortedFrom: 5, vars: { n: '5', i: '0', j: '1' }, note: 'Compare arr[1]=24 > arr[2]=38 (False)' },
  { line: 5, arr: [11, 24, 38, 16, 7], compare: [2, 3], sortedFrom: 5, vars: { n: '5', i: '0', j: '2' }, note: 'Compare arr[2]=38 > arr[3]=16 (True)' },
  { line: 6, arr: [11, 24, 16, 38, 7], compare: [2, 3], sortedFrom: 5, vars: { n: '5', i: '0', j: '2' }, note: 'Swap indices 2 and 3' },
  { line: 5, arr: [11, 24, 16, 38, 7], compare: [3, 4], sortedFrom: 5, vars: { n: '5', i: '0', j: '3' }, note: 'Compare arr[3]=38 > arr[4]=7 (True)' },
  { line: 6, arr: [11, 24, 16, 7, 38], compare: [3, 4], sortedFrom: 4, vars: { n: '5', i: '0', j: '3' }, note: '38 reaches final sorted position' },
  { line: 7, arr: [7, 11, 16, 24, 38], compare: null, sortedFrom: 0, vars: { n: '5', i: '4', j: '-' }, note: 'Sorted result returned: [7, 11, 16, 24, 38]' },
];

const FAQS = [
  {
    q: 'Do I need an account to write code, run supported languages, or download ZIP projects?',
    a: 'No. Registration is optional. Guest users can use the Monaco IDE, create multi-file folders, persist projects locally, run browser-supported runtimes, inspect visualizations, and export single files or full project ZIPs without logging in.',
  },
  {
    q: 'How does VEXORA execute code safely at zero cost?',
    a: 'Python, JavaScript, TypeScript, SQL, and HTML/CSS run inside isolated browser WebAssembly workers or sandboxed iframes. Native compiled languages (C, C++, Java) route to a separately deployable isolated container sandbox so host servers and Cloudflare Workers never execute arbitrary native binaries.',
  },
  {
    q: 'How is the Visualizer different from a static animation?',
    a: 'VEXORA defines a normalized ExecutionTrace schema. Instead of playing hardcoded videos, language adapters emit real line, variable, scope, and call-stack events that you can step backward and forward through, and any uncaptured runtime detail is explicitly disclosed in trace coverage.',
  },
  {
    q: 'Are user projects public by default?',
    a: 'Never. All saved projects are private by default. Sharing requires explicit opt-in, generates an unguessable share link, and can be revoked at any time.',
  },
];

export function LandingPage() {
  const { reducedMotion } = useTheme();
  const [stepIndex, setStepIndex] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= PREVIEW_STEPS.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, reducedMotion ? 1100 : 850);
    return () => window.clearInterval(timer);
  }, [isPlaying, reducedMotion]);

  const currentStep = PREVIEW_STEPS[stepIndex] ?? PREVIEW_STEPS[0]!;

  return (
    <div className="vx-grid-bg">
      <PageMeta
        title="VEXORA — Code. Visualize. Compete."
        description="An entirely new way to write programs, understand execution, master algorithms and challenge developers around the world."
      />

      {/* Hero Section */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--vx-border)] bg-[var(--vx-surface-1)]/90 text-xs font-medium text-[var(--vx-text-muted)] mb-6">
            <span className="vx-pulse-dot bg-[var(--vx-cyan)]" aria-hidden="true" />
            <span>Browser IDE • Execution Tracing • Multiplayer Coding</span>
          </div>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[var(--vx-text)] m-0 leading-[1.08]"
            style={{ fontFamily: 'var(--vx-font-display)' }}
          >
            Code. Visualize. Compete.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-[var(--vx-text-muted)] max-w-2xl leading-relaxed">
            An entirely new way to write programs, understand execution, master algorithms and
            challenge developers around the world.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/playground"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white font-semibold text-sm hover:brightness-110 no-underline transition-all shadow-sm"
            >
              <span>Start Coding</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/visualizer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--vx-radius-md)] border border-[var(--vx-border-strong)] bg-[var(--vx-surface-1)] text-[var(--vx-text)] font-semibold text-sm hover:bg-[var(--vx-surface-2)] no-underline transition-colors"
            >
              <Eye className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
              <span>Explore Visualizer</span>
            </Link>
          </div>
        </div>

        {/* Interactive Code Editor + Animated Visualization Preview */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <Panel className="lg:col-span-6 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)]">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--vx-text-muted)]">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" aria-hidden="true" />
                <span className="ml-2 text-[var(--vx-text)] font-medium">bubble_sort.py</span>
              </div>
              <Badge tone="cyan">Interactive Preview</Badge>
            </div>
            <div className="p-4 font-mono text-xs sm:text-sm leading-7 overflow-x-auto flex-1 bg-[var(--vx-surface-1)]">
              {PREVIEW_CODE.map((lineText, idx) => {
                const lineNum = idx + 1;
                const isActive = currentStep.line === lineNum;
                return (
                  <div
                    key={lineNum}
                    className={`flex items-center gap-4 px-2 rounded ${
                      isActive
                        ? 'bg-violet-500/18 border-l-2 border-[var(--vx-violet)] text-[var(--vx-text)]'
                        : 'text-[var(--vx-text-muted)]'
                    }`}
                  >
                    <span className="w-5 text-right select-none text-[var(--vx-text-subtle)]">
                      {lineNum}
                    </span>
                    <code className="whitespace-pre">{lineText}</code>
                  </div>
                );
              })}
            </div>
            <div className="px-4 py-2.5 border-t border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex items-center justify-between text-xs text-[var(--vx-text-muted)]">
              <span>Step {stepIndex + 1} of {PREVIEW_STEPS.length}</span>
              <Link to="/playground" className="text-[var(--vx-cyan)] hover:underline no-underline font-medium">
                Open in full Monaco IDE →
              </Link>
            </div>
          </Panel>

          <Panel className="lg:col-span-6 p-4 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--vx-border)]">
              <div>
                <h2 className="text-sm font-semibold text-[var(--vx-text)] m-0">
                  Execution Trace &amp; State Inspector
                </h2>
                <p className="text-xs text-[var(--vx-text-muted)] m-0 mt-0.5">
                  {currentStep.note}
                </p>
              </div>
              <div className="flex items-center gap-1.5" role="group" aria-label="Preview playback controls">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Restart preview"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex(0);
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Previous step"
                  disabled={stepIndex === 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((s) => Math.max(0, s - 1));
                  }}
                >
                  <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (stepIndex >= PREVIEW_STEPS.length - 1) setStepIndex(0);
                    setIsPlaying((p) => !p);
                  }}
                >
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
                  aria-label="Next step"
                  disabled={stepIndex === PREVIEW_STEPS.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((s) => Math.min(PREVIEW_STEPS.length - 1, s + 1));
                  }}
                >
                  <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Array Bar Visualization */}
            <div className="flex items-end justify-center gap-3 h-40 px-4 py-3 rounded-[var(--vx-radius-md)] bg-[var(--vx-bg)] border border-[var(--vx-border)]">
              {currentStep.arr.map((val, idx) => {
                const isComparing =
                  currentStep.compare &&
                  (currentStep.compare[0] === idx || currentStep.compare[1] === idx);
                const isSorted = idx >= currentStep.sortedFrom;
                const barColor = isComparing
                  ? 'bg-[var(--vx-amber)]'
                  : isSorted
                    ? 'bg-[var(--vx-green)]'
                    : 'bg-[var(--vx-violet)]';
                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5 flex-1 max-w-14">
                    <span className="text-xs font-mono text-[var(--vx-text)]">{val}</span>
                    <div
                      className={`w-full rounded-t-[var(--vx-radius-sm)] transition-all duration-300 ${barColor}`}
                      style={{ height: `${Math.max(18, val * 2.4)}px` }}
                    />
                    <span className="text-[11px] font-mono text-[var(--vx-text-subtle)]">
                      [{idx}]
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Variable Snapshot */}
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(currentStep.vars).map(([k, v]) => (
                <div
                  key={k}
                  className="px-3 py-2 rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-center justify-between font-mono text-xs"
                >
                  <span className="text-[var(--vx-text-muted)]">{k}</span>
                  <span className="text-[var(--vx-cyan)] font-semibold">{v}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </section>

      {/* Supported Programming Languages */}
      <section className="border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)]/60 py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <Badge tone="violet">Language Capability Registry</Badge>
              <h2
                className="text-2xl sm:text-3xl font-bold mt-2 mb-1 text-[var(--vx-text)]"
                style={{ fontFamily: 'var(--vx-font-display)' }}
              >
                11 Languages, Honest Runtime Capabilities
              </h2>
              <p className="text-sm text-[var(--vx-text-muted)] m-0">
                Every language supports Monaco syntax highlighting, templates, and ZIP export.
                Execution &amp; trace depth reflect actual configured runtimes.
              </p>
            </div>
            <Link
              to="/playground"
              className="text-sm font-medium text-[var(--vx-cyan)] hover:underline no-underline"
            >
              Try in Playground →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {ALL_LANGUAGES.map((lang) => (
              <Panel key={lang.id} className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-1 rounded bg-[var(--vx-surface-3)] font-mono text-xs font-semibold text-[var(--vx-cyan)]">
                      {lang.extension}
                    </span>
                    <span className="font-semibold text-sm text-[var(--vx-text)]">{lang.name}</span>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-[var(--vx-text-subtle)]">
                    {lang.category}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="neutral">Syntax</Badge>
                  {lang.capabilities.execute ? (
                    <Badge tone="green">Executable</Badge>
                  ) : lang.capabilities.livePreview ? (
                    <Badge tone="cyan">Live Preview</Badge>
                  ) : (
                    <Badge tone="amber">
                      {lang.capabilities.runtimeTarget === 'native-sandbox'
                        ? 'Sandbox'
                        : 'Planned'}
                    </Badge>
                  )}
                  {lang.capabilities.trace && (
                    <Badge tone="violet">Trace: {lang.capabilities.traceDepth}</Badge>
                  )}
                </div>
              </Panel>
            ))}
          </div>
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-16">
        <div className="mb-10 max-w-2xl">
          <h2
            className="text-2xl sm:text-3xl font-bold text-[var(--vx-text)] m-0"
            style={{ fontFamily: 'var(--vx-font-display)' }}
          >
            Built as One Cohesive Developer Ecosystem
          </h2>
          <p className="text-sm text-[var(--vx-text-muted)] mt-2">
            From single-file scripts to chess-style coding battles, every module shares one
            execution contract and design system.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Eye,
              title: 'Algorithm & Execution Visualizer',
              desc: 'Step forward and backward through variables, call stacks, recursion trees, arrays, trees, graphs, and educational memory diagrams.',
              to: '/visualizer',
              cta: 'Open Visualizer',
            },
            {
              icon: Trophy,
              title: 'Competitive Programming Judge',
              desc: 'Solve categorized problems with server-side hidden test case judging, Elo-style ratings, and separated activity XP.',
              to: '/problems',
              cta: 'Browse Problems',
            },
            {
              icon: Swords,
              title: 'Chess-Style Multiplayer Rooms',
              desc: 'Create private invite-code rooms, ready up with friends, race on synchronized server timers with independent workspaces.',
              to: '/rooms',
              cta: 'Multiplayer Rooms',
            },
            {
              icon: Bot,
              title: 'Provider-Independent AI Assistant',
              desc: 'Explain code, debug traces, and generate test cases using Gemini free tier or your own API key—never exposed in client bundles.',
              to: '/playground',
              cta: 'Launch IDE',
            },
            {
              icon: GitFork,
              title: 'Private-by-Default Project Sharing',
              desc: 'Keep projects private or explicitly generate revocable share links for source code and recorded execution animations.',
              to: '/explore',
              cta: 'Explore Projects',
            },
            {
              icon: GraduationCap,
              title: 'Interactive Learning Paths',
              desc: 'Follow structured Python, C++, TypeScript, and Algorithm paths wired directly into the live editor and visualizer.',
              to: '/learn',
              cta: 'Start Learning',
            },
          ].map(({ icon: Icon, title, desc, to, cta }) => (
            <Panel key={title} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="w-9 h-9 rounded-[var(--vx-radius-md)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-center justify-center text-[var(--vx-violet)] mb-3">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-[var(--vx-text)] m-0">{title}</h3>
                <p className="text-sm text-[var(--vx-text-muted)] mt-2 mb-0 leading-relaxed">
                  {desc}
                </p>
              </div>
              <Link
                to={to}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--vx-cyan)] hover:underline no-underline"
              >
                <span>{cta}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </Panel>
          ))}
        </div>
      </section>

      {/* Contribution Heatmap & Identity Architecture Showcase */}
      <section className="border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)]/60 py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <Badge tone="green">Developer Identity</Badge>
            <h2
              className="text-2xl sm:text-3xl font-bold mt-2 text-[var(--vx-text)]"
              style={{ fontFamily: 'var(--vx-font-display)' }}
            >
              Server-Validated Contribution Graph &amp; Streaks
            </h2>
            <p className="text-sm text-[var(--vx-text-muted)] mt-3 leading-relaxed">
              Contributions record meaningful coding milestones—accepted submissions, completed
              lessons, match participation, and shared visualizations—never page refreshes or
              bot spam.
            </p>
            <div className="mt-5 flex flex-wrap gap-3 text-xs text-[var(--vx-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[var(--vx-green)]" aria-hidden="true" />
                Timezone-aware streaks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
                Friend streak groups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Download className="w-4 h-4 text-[var(--vx-violet)]" aria-hidden="true" />
                Guest-to-account migration
              </span>
            </div>
          </div>

          <Panel className="lg:col-span-7 p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--vx-text-muted)]">
                Annual Activity Heatmap (Architectural Schematic)
              </span>
              <span className="text-xs text-[var(--vx-text-subtle)]">Less → More</span>
            </div>
            <div
              className="grid grid-cols-26 gap-1 overflow-x-auto pb-1"
              role="img"
              aria-label="Schematic preview of the annual developer contribution grid"
            >
              {Array.from({ length: 26 * 7 }).map((_, idx) => {
                const tier = (idx * 7 + (idx % 5) * 3) % 5;
                const colors = [
                  'bg-[var(--vx-surface-2)]',
                  'bg-emerald-900/50',
                  'bg-emerald-700/65',
                  'bg-emerald-500/80',
                  'bg-emerald-400',
                ];
                return (
                  <span
                    key={idx}
                    className={`w-3 h-3 rounded-[2px] ${colors[tier]}`}
                  />
                );
              })}
            </div>
          </Panel>
        </div>
      </section>

      {/* Capabilities Quick Highlights */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Panel className="p-5">
            <Cpu className="w-5 h-5 text-[var(--vx-cyan)] mb-2" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--vx-text)] m-0">Zero-Auth Downloads</h3>
            <p className="text-xs text-[var(--vx-text-muted)] mt-1.5 mb-0">
              Export single source files, individual batches, or full directory-preserving ZIP archives as a guest.
            </p>
          </Panel>
          <Panel className="p-5">
            <Layers className="w-5 h-5 text-[var(--vx-violet)] mb-2" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--vx-text)] m-0">Community Showcase</h3>
            <p className="text-xs text-[var(--vx-text-muted)] mt-1.5 mb-0">
              Explore opt-in shared visualizations, fork public algorithm demos, and learn from peers.
            </p>
          </Panel>
          <Panel className="p-5">
            <Sparkles className="w-5 h-5 text-[var(--vx-blue)] mb-2" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--vx-text)] m-0">Accessible by Design</h3>
            <p className="text-xs text-[var(--vx-text-muted)] mt-1.5 mb-0">
              Dark and light color schemes, keyboard navigation, reduced-motion support, and high contrast.
            </p>
          </Panel>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)]/60 py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2
            className="text-2xl font-bold text-[var(--vx-text)] mb-6"
            style={{ fontFamily: 'var(--vx-font-display)' }}
          >
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Panel key={item.q} className="overflow-hidden">
                  <h3 className="m-0 text-sm font-medium">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 bg-transparent border-0 text-[var(--vx-text)] cursor-pointer hover:bg-[var(--vx-surface-2)]/60"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  {isOpen && (
                    <div className="px-4 pb-4 text-sm text-[var(--vx-text-muted)] leading-relaxed border-t border-[var(--vx-border)] pt-3">
                      {item.a}
                    </div>
                  )}
                </Panel>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
