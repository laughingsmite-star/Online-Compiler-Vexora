import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Compass, Flame, Globe, Shield, Trophy, Users } from 'lucide-react';
import type { ContributionCategory, ContributionRecord, StreakState } from '@vexora/shared';
import { Badge, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/supabaseClient';
import { ContributionHeatmap } from '@/components/profile/ContributionHeatmap';
import type { UserProfile } from '@/context/AuthContext';

const ALGORITHM_CATALOG = [
  { id: 'bubble-sort', name: 'Bubble Sort', category: 'Sorting', complexity: 'O(n²)', space: 'O(1)' },
  { id: 'selection-sort', name: 'Selection Sort', category: 'Sorting', complexity: 'O(n²)', space: 'O(1)' },
  { id: 'insertion-sort', name: 'Insertion Sort', category: 'Sorting', complexity: 'O(n²)', space: 'O(1)' },
  { id: 'merge-sort', name: 'Merge Sort', category: 'Sorting', complexity: 'O(n log n)', space: 'O(n)' },
  { id: 'quick-sort', name: 'Quick Sort', category: 'Sorting', complexity: 'O(n log n) avg', space: 'O(log n)' },
  { id: 'heap-sort', name: 'Heap Sort', category: 'Sorting', complexity: 'O(n log n)', space: 'O(1)' },
  { id: 'linear-search', name: 'Linear Search', category: 'Searching', complexity: 'O(n)', space: 'O(1)' },
  { id: 'binary-search', name: 'Binary Search', category: 'Searching', complexity: 'O(log n)', space: 'O(1)' },
  { id: 'bfs-graph', name: 'Breadth-First Search (BFS)', category: 'Graphs', complexity: 'O(V + E)', space: 'O(V)' },
  { id: 'dfs-graph', name: 'Depth-First Search (DFS)', category: 'Graphs', complexity: 'O(V + E)', space: 'O(V)' },
  { id: 'dp-fib', name: 'Dynamic Programming (Tabulation)', category: 'Dynamic Programming', complexity: 'O(n)', space: 'O(n)' },
  { id: 'backtracking-subsets', name: 'Backtracking (Subsets)', category: 'Backtracking', complexity: 'O(n · 2ⁿ)', space: 'O(n)' },
];

export function AlgorithmsPage() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Algorithm Library — VEXORA"
        description="Explore sorting, searching, graph traversal, dynamic programming, and backtracking algorithms."
      />
      <div>
        <Badge tone="violet">Algorithm Catalog</Badge>
        <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Algorithm Library
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] m-0">
          Theoretical complexities and interactive visualizer modules.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ALGORITHM_CATALOG.map((alg) => (
          <Panel key={alg.name} className="p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold m-0">{alg.name}</h2>
                <Badge tone="cyan">{alg.category}</Badge>
              </div>
              <p className="text-xs text-[var(--vx-text-muted)] mt-2 mb-0 font-mono">
                Time: {alg.complexity} • Space: {alg.space}
              </p>
            </div>
            <Link
              to={`/visualizer?preset=${alg.id}`}
              className="text-xs font-medium text-[var(--vx-cyan)] hover:underline no-underline"
            >
              Inspect in Visualizer →
            </Link>
          </Panel>
        ))}
      </div>
    </div>
  );
}

const LEARNING_PATHS = [
  { title: 'Python Fundamentals', level: 'Beginner', focus: 'Syntax, loops, functions, lists & tracing' },
  { title: 'Data Structures & Memory', level: 'Intermediate', focus: 'Arrays, linked lists, stacks, queues, trees' },
  { title: 'Algorithms & Complexity', level: 'Intermediate', focus: 'Sorting, searching, graphs, DP & Big-O' },
  { title: 'C & C++ Memory Foundations', level: 'Intermediate', focus: 'Pointers, stack vs heap, references' },
  { title: 'TypeScript & Modern JS', level: 'Beginner', focus: 'Types, async execution, recursion' },
  { title: 'Competitive Programming Bootcamp', level: 'Advanced', focus: 'Problem patterns, greedy, number theory' },
];

export function LearnPage() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Learning Paths — VEXORA"
        description="Structured programming, data structure, and algorithm learning paths connected to the execution visualizer."
      />
      <div>
        <Badge tone="green">Structured Curriculum</Badge>
        <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Learning Environment
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] m-0">
          Interactive lessons wired to the IDE and Visualizer (full progress sync activates in Phase 5 &amp; 8).
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {LEARNING_PATHS.map((path) => (
          <Panel key={path.title} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <BookOpen className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
              <Badge tone="neutral">{path.level}</Badge>
            </div>
            <h2 className="text-base font-semibold m-0">{path.title}</h2>
            <p className="text-xs text-[var(--vx-text-muted)] m-0">{path.focus}</p>
            <Link
              to="/playground"
              className="inline-block text-xs font-medium text-[var(--vx-violet)] hover:underline no-underline"
            >
              Open Starter Playground →
            </Link>
          </Panel>
        ))}
      </div>
    </div>
  );
}

interface ContestRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  cadence: string;
  starts_at: string;
  ends_at: string;
  is_rated: boolean;
}

export function ContestsPage() {
  const [contests, setContests] = useState<ContestRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('contests')
        .select('id, slug, title, description, cadence, starts_at, ends_at, is_rated')
        .order('starts_at', { ascending: false })
        .limit(20);
      if (!cancelled) {
        setContests((data as ContestRow[] | null) ?? []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <EmptyBackendState
        badge="Competitions — Backend Required"
        title="Contests & Campaigns"
        description="Configure Supabase to browse live contests and register with server-validated submissions. No fabricated contests or participant counts are displayed."
        icon={Flame}
        actionLabel="Practice Problems"
        actionTo="/problems"
      />
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Contests — VEXORA"
        description="Browse scheduled and active VEXORA competitive programming contests."
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="violet">Rated &amp; Practice Contests</Badge>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Competitions
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Live schedules pulled directly from PostgreSQL. Server-authoritative judging only.
          </p>
        </div>
        <Link
          to="/rooms"
          className="px-4 py-2 rounded-[var(--vx-radius-sm)] bg-[var(--vx-violet)] text-white text-xs font-medium no-underline hover:opacity-90"
        >
          Host Private Duel
        </Link>
      </div>

      {loading ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading contests…</Panel>
      ) : contests.length === 0 ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">
          No contests are currently published in this Supabase project. Try solving problems in{' '}
          <Link to="/problems" className="text-[var(--vx-cyan)] underline">
            /problems
          </Link>{' '}
          or creating a private room in{' '}
          <Link to="/rooms" className="text-[var(--vx-cyan)] underline">
            /rooms
          </Link>
          .
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contests.map((contest) => {
            const now = Date.now();
            const startMs = Date.parse(contest.starts_at);
            const endMs = Date.parse(contest.ends_at);
            const status = now < startMs ? 'upcoming' : now <= endMs ? 'running' : 'ended';
            return (
              <Panel key={contest.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={status === 'running' ? 'green' : contest.is_rated ? 'violet' : 'neutral'}>
                    {contest.cadence} · {status}
                  </Badge>
                  <span className="text-[11px] font-mono text-[var(--vx-text-muted)]">
                    {contest.is_rated ? 'Rated (Elo)' : 'Unrated'}
                  </span>
                </div>
                <h2 className="text-base font-semibold m-0">{contest.title}</h2>
                {contest.description && (
                  <p className="text-xs text-[var(--vx-text-muted)] m-0">{contest.description}</p>
                )}
                <div className="text-[11px] text-[var(--vx-text-dim)] font-mono">
                  {new Date(contest.starts_at).toLocaleString()} → {new Date(contest.ends_at).toLocaleString()}
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface LeaderboardRow {
  username: string;
  display_name: string;
  competitive_rating: number;
  xp: number;
  level: number;
  privacy_settings: { showRating?: boolean } | null;
}

export function LeaderboardsPage() {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('username, display_name, competitive_rating, xp, level, privacy_settings')
        .eq('is_public', true)
        .order('competitive_rating', { ascending: false })
        .limit(50);
      if (!cancelled) {
        const visible = ((data as LeaderboardRow[] | null) ?? []).filter(
          (r) => r.privacy_settings?.showRating !== false
        );
        setRows(visible);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <EmptyBackendState
        badge="Validated Rankings — Backend Required"
        title="Competitive Leaderboards"
        description="Global and friends rankings populate strictly from server-validated match and contest verdicts once Supabase is connected."
        icon={Trophy}
        actionLabel="Browse Problems"
        actionTo="/problems"
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Leaderboards — VEXORA"
        description="Server-validated competitive rating and XP rankings on VEXORA."
      />
      <div>
        <Badge tone="violet">Server-Validated Elo</Badge>
        <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Global Leaderboard
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] m-0">
          Only users who opt in to public rating visibility appear here. Ratings update exclusively via server-side judging.
        </p>
      </div>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-[var(--vx-text-muted)]">Loading standings…</div>
        ) : rows.length === 0 ? (
          <div className="p-6 text-sm text-[var(--vx-text-muted)]">
            No public rated competitors yet. Compete in a rated room or contest to appear on the board.
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--vx-border)] text-[var(--vx-text-muted)] uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Developer</th>
                <th className="py-3 px-4">Elo Rating</th>
                <th className="py-3 px-4">Level</th>
                <th className="py-3 px-4">XP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => (
                <tr key={r.username} className="border-b border-[var(--vx-border)] last:border-b-0">
                  <td className="py-3 px-4 font-mono text-[var(--vx-text-muted)]">{index + 1}</td>
                  <td className="py-3 px-4 font-medium">
                    <Link to={`/u/${r.username}`} className="text-[var(--vx-text)] hover:text-[var(--vx-cyan)] no-underline">
                      {r.display_name || `@${r.username}`} <span className="text-[var(--vx-text-dim)] font-mono">@{r.username}</span>
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-mono text-[var(--vx-cyan)]">{r.competitive_rating}</td>
                  <td className="py-3 px-4 font-mono">Lv {r.level}</td>
                  <td className="py-3 px-4 font-mono text-[var(--vx-text-muted)]">{r.xp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

export function CommunityPage() {
  return (
    <EmptyBackendState
      badge="Phase 8 — Public Community"
      title="Developer Community"
      description="Featured community visualizations, discussions, and challenges appear here once Supabase community tables are connected."
      icon={Users}
      actionLabel="Explore Docs"
      actionTo="/docs"
    />
  );
}

export function ExplorePage() {
  return (
    <EmptyBackendState
      badge="Phase 8 — Opt-In Public Shares"
      title="Explore Shared Projects"
      description="Only projects explicitly marked public by their owners appear here. Private user projects are never listed automatically."
      icon={Compass}
      actionLabel="Build in Playground"
      actionTo="/playground"
    />
  );
}

export function PublicProfilePage() {
  const { username } = useParams();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [records, setRecords] = useState<ContributionRecord[]>([]);
  const [streak, setStreak] = useState<StreakState>({
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    timezone: 'UTC',
    freezeTokens: 0,
  });
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !username) {
      setLoading(false);
      return;
    }
    let active = true;
    supabase
      .from('profiles')
      .select('*')
      .ilike('username', username)
      .eq('is_public', true)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!active) return;
        if (data) {
          const prof = data as UserProfile;
          setProfile(prof);
          if (prof.privacy_settings?.showHeatmap !== false) {
            const { data: contribRows } = await supabase
              .from('contributions')
              .select('activity_date, category, points')
              .eq('user_id', prof.id);
            if (active && contribRows) {
              setRecords(
                contribRows.map((r) => ({
                  date: String(r.activity_date),
                  category: r.category as ContributionCategory,
                  points: Number(r.points ?? 1),
                }))
              );
            }
            const { data: streakRow } = await supabase
              .from('streaks')
              .select('*')
              .eq('user_id', prof.id)
              .maybeSingle();
            if (active && streakRow) {
              setStreak({
                currentStreak: Number(streakRow.current_streak ?? 0),
                longestStreak: Number(streakRow.longest_streak ?? 0),
                lastActiveDate: (streakRow.last_active_date as string | null) ?? null,
                timezone: String(streakRow.timezone ?? 'UTC'),
                freezeTokens: Number(streakRow.freeze_tokens ?? 0),
              });
            }
          }
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  if (!isSupabaseConfigured) {
    return (
      <EmptyBackendState
        badge="Public Developer Profile"
        title={`Profile: @${username ?? 'unknown'}`}
        description="Public developer profiles, contribution heatmaps, badges, and competitive ratings resolve from Supabase once configured."
        icon={Globe}
        actionLabel="Back to Home"
        actionTo="/"
      />
    );
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading profile...</Panel>
      </div>
    );
  }

  if (!profile) {
    return (
      <EmptyBackendState
        badge="Profile Unavailable"
        title={`@${username ?? 'unknown'} not found`}
        description="This developer profile does not exist or is set to private."
        icon={Globe}
        actionLabel="Explore Community"
        actionTo="/explore"
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta title={`@${profile.username} — VEXORA`} description={profile.bio || `Public VEXORA profile for @${profile.username}`} />
      <Panel className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
              {profile.display_name || `@${profile.username}`}
            </h1>
            <div className="text-xs font-mono text-[var(--vx-text-muted)]">@{profile.username}</div>
          </div>
          <div className="flex gap-2">
            <Badge tone="violet">Level {profile.level}</Badge>
            {profile.privacy_settings?.showRating !== false && (
              <Badge tone="cyan">Rating {profile.competitive_rating}</Badge>
            )}
          </div>
        </div>
        {profile.bio && <p className="text-sm text-[var(--vx-text-muted)] m-0">{profile.bio}</p>}
      </Panel>

      {profile.privacy_settings?.showHeatmap !== false && (
        <ContributionHeatmap records={records} streak={streak} title="Public Contributions" />
      )}
    </div>
  );
}

export function SharedProjectPage() {
  const { projectId } = useParams();
  return (
    <EmptyBackendState
      badge="Opt-In Project Share"
      title={`Shared Project: ${projectId ?? 'unknown'}`}
      description="Public shared projects and revocable visualization links resolve via the Cloudflare Worker /shares API in Phase 8."
      icon={Shield}
      actionLabel="Open Playground"
      actionTo="/playground"
    />
  );
}

function EmptyBackendState({
  badge,
  title,
  description,
  icon: Icon,
  actionLabel,
  actionTo,
}: {
  badge: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  actionLabel: string;
  actionTo: string;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
      <PageMeta title={`${title} — VEXORA`} description={description} />
      <Panel className="p-8 text-center space-y-4">
        <div className="w-11 h-11 rounded-full bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-center justify-center mx-auto text-[var(--vx-cyan)]">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <Badge tone="amber">{badge}</Badge>
        <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
          {title}
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] max-w-xl mx-auto m-0 leading-relaxed">
          {description}
        </p>
        <div className="pt-2">
          <Link
            to={actionTo}
            className="inline-flex items-center px-4 py-2 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white text-sm font-medium no-underline hover:brightness-110"
          >
            {actionLabel}
          </Link>
        </div>
      </Panel>
    </div>
  );
}
