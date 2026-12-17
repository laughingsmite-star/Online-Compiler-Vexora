import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  FolderGit2,
  History,
  LayoutDashboard,
  Lock,
  Settings,
  UploadCloud,
  User,
} from 'lucide-react';
import {
  buildContentDraftTemplate,
  calculateLevelFromXp,
  type ContentDraftInput,
  type ContributionCategory,
  type ContributionRecord,
  type StreakState,
} from '@vexora/shared';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { getSupabaseClient } from '@/lib/supabase/supabaseClient';
import { loadGuestContributions, loadGuestStreak } from '@/lib/guestActivity';
import { ContributionHeatmap } from '@/components/profile/ContributionHeatmap';
import { AiAssistantPanel } from '@/components/ide/AiAssistantPanel';
import { clearByokConfig, loadByokConfig, maskApiKey } from '@/lib/ai/byokStore';

function AuthGateCard({
  title,
  description,
  icon: Icon,
  phaseNote,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  phaseNote: string;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <PageMeta title={`${title} — VEXORA`} description={description} />
      <Panel className="p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[var(--vx-radius-md)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-center justify-center text-[var(--vx-violet)]">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <Badge tone="cyan">{phaseNote}</Badge>
            <h1 className="text-2xl font-bold m-0 mt-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
              {title}
            </h1>
          </div>
        </div>
        <p className="text-sm text-[var(--vx-text-muted)] m-0 leading-relaxed">{description}</p>
        <div className="p-3.5 rounded-[var(--vx-radius-md)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-start gap-2.5 text-xs text-[var(--vx-text-muted)]">
          <Lock className="w-4 h-4 shrink-0 text-[var(--vx-amber)] mt-0.5" aria-hidden="true" />
          <span>
            Connect Supabase Auth (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) and sign in to
            unlock cloud-synced social and multiplayer features.
          </span>
        </div>
        <div className="pt-1 flex flex-wrap gap-3">
          <Link
            to="/playground"
            className="inline-flex items-center px-4 py-2 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white text-sm font-medium no-underline hover:brightness-110"
          >
            Open Local Guest IDE
          </Link>
          <Link
            to="/docs"
            className="inline-flex items-center px-4 py-2 rounded-[var(--vx-radius-md)] border border-[var(--vx-border-strong)] text-[var(--vx-text)] text-sm font-medium no-underline hover:bg-[var(--vx-surface-2)]"
          >
            Read Architecture Docs
          </Link>
        </div>
      </Panel>
    </div>
  );
}

export function DashboardPage() {
  const { configured, user, profile, migrateGuestProjectToCloud } = useAuth();
  const [records, setRecords] = useState<ContributionRecord[]>(() => loadGuestContributions());
  const [streak, setStreak] = useState<StreakState>(() => loadGuestStreak());
  const [migrationStatus, setMigrationStatus] = useState<string | null>(null);
  const [draftKind, setDraftKind] = useState<ContentDraftInput['kind']>('coding_tip');
  const [draftTopic, setDraftTopic] = useState('Execution Trace Step-Back Debugging');
  const [generatedDraft, setGeneratedDraft] = useState('');

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;

    supabase
      .from('contributions')
      .select('activity_date, category, points')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) {
          setRecords(
            data.map((r) => ({
              date: String(r.activity_date),
              category: r.category as ContributionCategory,
              points: Number(r.points ?? 1),
            }))
          );
        }
      });

    supabase
      .from('streaks')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setStreak({
            currentStreak: Number(data.current_streak ?? 0),
            longestStreak: Number(data.longest_streak ?? 0),
            lastActiveDate: (data.last_active_date as string | null) ?? null,
            timezone: String(data.timezone ?? 'UTC'),
            freezeTokens: Number(data.freeze_tokens ?? 1),
          });
        }
      });
  }, [user]);

  const xpInfo = calculateLevelFromXp(profile?.xp ?? 0);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Developer Dashboard — VEXORA"
        description="Track your contributions, timezone-aware coding streaks, XP level, and saved projects."
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <LayoutDashboard className="w-5 h-5 text-[var(--vx-violet)]" aria-hidden="true" />
            <Badge tone={user ? 'green' : 'amber'}>
              {user ? `Signed in as @${profile?.username ?? 'developer'}` : 'Local Guest Session'}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Developer Dashboard
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            {user
              ? `Level ${xpInfo.level} • ${profile?.xp ?? 0} XP • Competitive Rating ${profile?.competitive_rating ?? 1200}`
              : configured
                ? 'Showing real local guest activity recorded in this browser. Sign in to sync across devices.'
                : 'Supabase is unconfigured in this build; displaying real local browser activity and guest workspace.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user && (
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const res = await migrateGuestProjectToCloud();
                setMigrationStatus(
                  res.error
                    ? `Migration failed: ${res.error}`
                    : `Imported local guest project to cloud (${res.projectId}).`
                );
              }}
            >
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
              <span>Migrate Local Project to Cloud</span>
            </Button>
          )}
          <Link
            to="/playground"
            className="inline-flex items-center px-4 py-2 rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white text-sm font-medium no-underline hover:brightness-110"
          >
            Open IDE
          </Link>
        </div>
      </div>

      {migrationStatus && (
        <Panel className="p-3 text-xs text-[var(--vx-cyan)]">{migrationStatus}</Panel>
      )}

      <ContributionHeatmap
        records={records}
        streak={streak}
        title={user ? 'Validated Contribution Graph' : 'Local Guest Activity Graph'}
        subtitle={
          user
            ? 'Backed by server-validated contributions and timezone-aware streak rules.'
            : 'Earned from real code executions and traces in this browser (never page refreshes).'
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Panel className="p-5 space-y-2">
          <h2 className="text-sm font-semibold m-0">Local &amp; Cloud Projects</h2>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Guest files remain in IndexedDB until you export ZIPs or explicitly migrate them to your
            account.
          </p>
          <Link to="/projects" className="text-xs text-[var(--vx-cyan)] hover:underline no-underline">
            Manage Projects →
          </Link>
        </Panel>
        <Panel className="p-5 space-y-2">
          <h2 className="text-sm font-semibold m-0">Execution Visualizer</h2>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Record real step-by-step execution traces for sorting, searching, graphs, and recursion.
          </p>
          <Link to="/visualizer" className="text-xs text-[var(--vx-cyan)] hover:underline no-underline">
            Open Visualizer →
          </Link>
        </Panel>
        <Panel className="p-5 space-y-2">
          <h2 className="text-sm font-semibold m-0">AI Key &amp; Preferences</h2>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Configure your free Gemini API key (BYOK), theme, and reduced-motion accessibility.
          </p>
          <Link to="/settings" className="text-xs text-[var(--vx-cyan)] hover:underline no-underline">
            Open Settings →
          </Link>
        </Panel>
      </div>

      {/* Owner-Approved Content Assistant (Draft Only) */}
      <Panel className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge tone="amber">Draft Only — Owner Approval Required</Badge>
            <h2 className="text-base font-semibold m-0 mt-1">Organic Content Assistant</h2>
            <p className="text-xs text-[var(--vx-text-muted)] m-0">
              Generate educational coding tips, algorithm spotlights, or campaign drafts locally. Nothing is ever published externally without explicit owner review.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Draft category"
            value={draftKind}
            onChange={(e) => setDraftKind(e.target.value as ContentDraftInput['kind'])}
            className="px-3 py-1.5 text-xs rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
          >
            <option value="coding_tip">Coding Tip</option>
            <option value="algorithm_spotlight">Algorithm Spotlight</option>
            <option value="campaign_announcement">Campaign Announcement</option>
            <option value="release_notes">Release Notes</option>
          </select>
          <input
            type="text"
            aria-label="Draft topic"
            value={draftTopic}
            onChange={(e) => setDraftTopic(e.target.value)}
            placeholder="Topic..."
            className="flex-1 min-w-48 px-3 py-1.5 text-xs rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              setGeneratedDraft(
                buildContentDraftTemplate({
                  kind: draftKind,
                  topic: draftTopic,
                  targetRoute: draftKind === 'algorithm_spotlight' ? '/visualizer' : '/learn',
                })
              )
            }
          >
            Generate Markdown Draft
          </Button>
        </div>
        {generatedDraft && (
          <pre className="p-3 rounded bg-[var(--vx-bg)] border border-[var(--vx-border)] text-xs font-mono whitespace-pre-wrap m-0 text-[var(--vx-text)]">
            {generatedDraft}
          </pre>
        )}
      </Panel>
    </div>
  );
}

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [isPublic, setIsPublic] = useState(profile?.is_public ?? true);
  const [showHeatmap, setShowHeatmap] = useState(profile?.privacy_settings?.showHeatmap ?? true);
  const [showRating, setShowRating] = useState(profile?.privacy_settings?.showRating ?? true);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name);
      setBio(profile.bio);
      setIsPublic(profile.is_public);
      setShowHeatmap(profile.privacy_settings?.showHeatmap ?? true);
      setShowRating(profile.privacy_settings?.showRating ?? true);
    }
  }, [profile]);

  if (!user || !profile) {
    return (
      <AuthGateCard
        title="Personal Profile"
        description="Sign in to customize your public username, biography, programming interests, and statistic visibility."
        icon={User}
        phaseNote="Account Required"
      />
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        bio: bio.trim(),
        is_public: isPublic,
        privacy_settings: {
          ...profile?.privacy_settings,
          showHeatmap,
          showRating,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (error) {
      setSaveMsg(`Error: ${error.message}`);
    } else {
      await refreshProfile();
      setSaveMsg('Profile updated.');
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta title="Personal Profile — VEXORA" description="Edit your VEXORA developer profile and privacy settings." />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Profile: @{profile.username}
        </h1>
        <Link to={`/u/${profile.username}`} className="text-xs text-[var(--vx-cyan)] hover:underline no-underline">
          View Public Profile →
        </Link>
      </div>

      <Panel className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="prof-display" className="block text-xs text-[var(--vx-text-muted)] mb-1">
              Display Name
            </label>
            <input
              id="prof-display"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
            />
          </div>
          <div>
            <label htmlFor="prof-bio" className="block text-xs text-[var(--vx-text-muted)] mb-1">
              Biography
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--vx-border)] text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              <span>Make public profile discoverable at /u/{profile.username}</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} />
              <span>Display contribution heatmap publicly</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showRating} onChange={(e) => setShowRating(e.target.checked)} />
              <span>Display competitive rating publicly</span>
            </label>
          </div>

          {saveMsg && <p className="text-xs text-[var(--vx-cyan)] m-0">{saveMsg}</p>}
          <Button type="submit" variant="primary">
            Save Profile
          </Button>
        </form>
      </Panel>
    </div>
  );
}

interface CloudProjectRow {
  id: string;
  title: string;
  default_language: string;
  is_public: boolean;
  updated_at: string;
  activeShareSlug?: string | null;
}

export function ProjectsPage() {
  const { user, migrateGuestProjectToCloud } = useAuth();
  const [projects, setProjects] = useState<CloudProjectRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadProjects = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    const [{ data: projRows }, { data: shareRows }] = await Promise.all([
      supabase
        .from('projects')
        .select('id, title, default_language, is_public, updated_at')
        .eq('owner_id', user.id)
        .order('updated_at', { ascending: false }),
      supabase
        .from('shared_projects')
        .select('project_id, slug')
        .eq('owner_id', user.id)
        .eq('is_revoked', false),
    ]);
    const slugMap = new Map<string, string>();
    for (const s of shareRows ?? []) {
      slugMap.set(String(s.project_id), String(s.slug));
    }
    setProjects(
      ((projRows as CloudProjectRow[] | null) ?? []).map((p) => ({
        ...p,
        activeShareSlug: slugMap.get(p.id) ?? null,
      }))
    );
    setLoading(false);
  }, [user]);

  const handleEnableShare = async (proj: CloudProjectRow) => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    const randomBytes = new Uint8Array(4);
    window.crypto.getRandomValues(randomBytes);
    const suffix = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const slug = `${proj.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${suffix}`;
    const { error } = await supabase.from('shared_projects').insert({
      project_id: proj.id,
      owner_id: user.id,
      slug,
      title: proj.title,
      summary: `Shared ${proj.default_language} project`,
      is_revoked: false,
    });
    if (error) {
      setStatusMsg(`Failed to enable sharing: ${error.message}`);
      return;
    }
    await supabase.from('projects').update({ is_public: true }).eq('id', proj.id).eq('owner_id', user.id);
    setStatusMsg(`Public link enabled: /p/${slug}`);
    await loadProjects();
  };

  const handleRevokeShare = async (proj: CloudProjectRow) => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    await supabase
      .from('shared_projects')
      .update({ is_revoked: true, revoked_at: new Date().toISOString() })
      .eq('project_id', proj.id)
      .eq('owner_id', user.id)
      .eq('is_revoked', false);
    await supabase.from('projects').update({ is_public: false }).eq('id', proj.id).eq('owner_id', user.id);
    setStatusMsg(`Revoked public sharing for "${proj.title}". Project is private again.`);
    await loadProjects();
  };

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  if (!user) {
    return (
      <AuthGateCard
        title="Saved Cloud Projects"
        description="Sign in to save private-by-default multi-file projects in Supabase and manage opt-in revocable share links."
        icon={FolderGit2}
        phaseNote="Account Required"
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta title="Saved Projects — VEXORA" description="Manage private-by-default cloud projects." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Cloud Projects
          </h1>
          <p className="text-xs text-[var(--vx-text-muted)] m-0 mt-1">
            All projects are private by default until you explicitly enable sharing.
          </p>
        </div>
        <Button
          size="sm"
          variant="primary"
          onClick={async () => {
            const res = await migrateGuestProjectToCloud();
            setStatusMsg(res.error ? res.error : 'Imported local guest workspace to cloud.');
            await loadProjects();
          }}
        >
          Import Local Workspace
        </Button>
      </div>

      {statusMsg && <Panel className="p-3 text-xs text-[var(--vx-cyan)]">{statusMsg}</Panel>}

      {loading ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading projects...</Panel>
      ) : projects.length === 0 ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">
          No cloud projects yet. Click <strong>Import Local Workspace</strong> to save your local
          IDE files privately to your account.
        </Panel>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <Panel key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-[var(--vx-text)]">{p.title}</div>
                <div className="text-xs text-[var(--vx-text-muted)]">
                  Default: {p.default_language} • Updated {new Date(p.updated_at).toLocaleDateString()}
                </div>
                {p.activeShareSlug && (
                  <Link to={`/p/${p.activeShareSlug}`} className="text-xs font-mono text-[var(--vx-cyan)] hover:underline">
                    /p/{p.activeShareSlug}
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={p.is_public ? 'green' : 'neutral'}>
                  {p.is_public ? 'Public' : 'Private'}
                </Badge>
                {p.activeShareSlug || p.is_public ? (
                  <Button size="sm" variant="secondary" onClick={() => void handleRevokeShare(p)}>
                    Revoke Share
                  </Button>
                ) : (
                  <Button size="sm" variant="primary" onClick={() => void handleEnableShare(p)}>
                    Share Publicly
                  </Button>
                )}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

interface SubmissionHistoryRow {
  id: string;
  language: string;
  verdict: string;
  passed_count: number;
  total_count: number;
  runtime_ms: number | null;
  created_at: string;
}

export function MatchesPage() {
  const { user, profile } = useAuth();
  const [submissions, setSubmissions] = useState<SubmissionHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('submissions')
        .select('id, language, verdict, passed_count, total_count, runtime_ms, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (!cancelled) {
        setSubmissions((data as SubmissionHistoryRow[] | null) ?? []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user || !profile) {
    return (
      <AuthGateCard
        title="Competition & Match History"
        description="Sign in to view your server-verified submissions, multiplayer duel verdicts, and Elo rating."
        icon={History}
        phaseNote="Competitive History"
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta title="Match & Submission History — VEXORA" description="Review your server-verified submissions and competitive rating." />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="violet">Verified History</Badge>
          <h1 className="text-2xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Submissions &amp; Matches
          </h1>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Current Rating: <span className="font-mono text-[var(--vx-cyan)]">{profile.competitive_rating} Elo</span>
          </p>
        </div>
        <Link to="/problems" className="text-xs text-[var(--vx-violet)] hover:underline no-underline">
          Solve Problems →
        </Link>
      </div>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-[var(--vx-text-muted)]">Loading submissions…</div>
        ) : submissions.length === 0 ? (
          <div className="p-6 text-sm text-[var(--vx-text-muted)]">
            No server-judged submissions recorded yet. Open <Link to="/problems" className="text-[var(--vx-cyan)] underline">/problems</Link> or <Link to="/rooms" className="text-[var(--vx-cyan)] underline">/rooms</Link> to submit.
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--vx-border)] text-[var(--vx-text-muted)] text-[10px] uppercase">
                <th className="py-2.5 px-4">Verdict</th>
                <th className="py-2.5 px-4">Language</th>
                <th className="py-2.5 px-4">Cases</th>
                <th className="py-2.5 px-4">Runtime</th>
                <th className="py-2.5 px-4">Time</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id} className="border-b border-[var(--vx-border)] last:border-b-0">
                  <td className="py-2.5 px-4">
                    <Badge tone={s.verdict === 'accepted' ? 'green' : 'amber'}>{s.verdict}</Badge>
                  </td>
                  <td className="py-2.5 px-4 font-mono">{s.language}</td>
                  <td className="py-2.5 px-4 font-mono">
                    {s.passed_count}/{s.total_count}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[var(--vx-text-muted)]">
                    {s.runtime_ms != null ? `${s.runtime_ms} ms` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--vx-text-muted)]">
                    {new Date(s.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadNotifications = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    const { data } = await supabase
      .from('notifications')
      .select('id, kind, title, body, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    setItems((data as NotificationRow[] | null) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  if (!user) {
    return (
      <AuthGateCard
        title="Notifications"
        description="Sign in to receive friend requests, room invitations, campaign milestones, and streak updates."
        icon={Bell}
        phaseNote="Authenticated Route"
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-5">
      <PageMeta title="Notifications — VEXORA" description="Your VEXORA notifications and invitations." />
      <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
        Notifications
      </h1>
      {loading ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading notifications…</Panel>
      ) : items.length === 0 ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">No notifications yet.</Panel>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Panel key={n.id} className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone={n.is_read ? 'neutral' : 'cyan'}>{n.kind}</Badge>
                  <span className="font-semibold text-sm">{n.title}</span>
                </div>
                <p className="text-xs text-[var(--vx-text-muted)] m-0">{n.body}</p>
              </div>
              {!n.is_read && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const supabase = getSupabaseClient();
                    if (!supabase) return;
                    await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
                    await loadNotifications();
                  }}
                >
                  Mark read
                </Button>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsPage() {
  const { mode, setMode, reducedMotion, setReducedMotion } = useTheme();
  const [byok, setByok] = useState(() => loadByokConfig());
  const [timezone, setTimezone] = useState(
    () => window.localStorage.getItem('vexora.timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [showKeySetup, setShowKeySetup] = useState(false);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta
        title="Settings — VEXORA"
        description="Configure VEXORA theme, timezone, accessibility preferences, and personal BYOK AI keys."
      />
      <div className="flex items-center gap-3">
        <Settings className="w-6 h-6 text-[var(--vx-violet)]" aria-hidden="true" />
        <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Preferences &amp; Accessibility
        </h1>
      </div>

      <Panel className="p-6 space-y-5">
        <div>
          <label htmlFor="theme-select" className="block text-sm font-medium text-[var(--vx-text)] mb-1.5">
            Interface Theme
          </label>
          <select
            id="theme-select"
            value={mode}
            onChange={(e) => setMode(e.target.value as ThemeMode)}
            className="px-3 py-2 rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-sm text-[var(--vx-text)]"
          >
            <option value="dark">Dark Charcoal</option>
            <option value="light">Light Studio</option>
            <option value="system">Match System Preference</option>
          </select>
        </div>

        <div className="pt-3 border-t border-[var(--vx-border)]">
          <label htmlFor="tz-input" className="block text-sm font-medium text-[var(--vx-text)] mb-1.5">
            Streak Timezone (IANA)
          </label>
          <input
            id="tz-input"
            type="text"
            value={timezone}
            onChange={(e) => {
              setTimezone(e.target.value);
              window.localStorage.setItem('vexora.timezone', e.target.value);
            }}
            className="px-3 py-2 rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-sm font-mono text-[var(--vx-text)]"
          />
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--vx-border)]">
          <div>
            <div className="text-sm font-medium text-[var(--vx-text)]">Reduced Motion</div>
            <p className="text-xs text-[var(--vx-text-muted)] m-0">
              Minimizes non-essential spatial animations across the visualizer and UI.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Enable reduced motion"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            className="w-4 h-4"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--vx-border)]">
          <div>
            <div className="text-sm font-medium text-[var(--vx-text)]">AI Assistant Key (BYOK)</div>
            <p className="text-xs text-[var(--vx-text-muted)] m-0">
              {byok
                ? `Configured ${byok.provider} key (${maskApiKey(byok.apiKey)}) stored in ${byok.storageMode}Storage.`
                : 'No personal AI API key saved in this browser. Follow the guided setup to add your free Gemini key.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowKeySetup((v) => !v)}>
              {showKeySetup ? 'Hide Setup' : 'Configure Key'}
            </Button>
            {byok && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  clearByokConfig();
                  setByok(null);
                }}
              >
                Clear Saved Key
              </Button>
            )}
          </div>
        </div>

        {showKeySetup && (
          <div className="pt-3 border-t border-[var(--vx-border)]">
            <AiAssistantPanel
              language="python"
              fileName="settings-test.py"
              code="print('hello')"
              selectedCode=""
              trace={null}
            />
          </div>
        )}
      </Panel>
    </div>
  );
}
