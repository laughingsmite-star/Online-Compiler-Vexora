import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bell,
  FolderGit2,
  History,
  LayoutDashboard,
  Lock,
  Settings,
  Swords,
  UploadCloud,
  User,
  Users,
} from 'lucide-react';
import {
  calculateLevelFromXp,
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
    const { data } = await supabase
      .from('projects')
      .select('id, title, default_language, is_public, updated_at')
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false });
    setProjects((data as CloudProjectRow[] | null) ?? []);
    setLoading(false);
  }, [user]);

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
            <Panel key={p.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-[var(--vx-text)]">{p.title}</div>
                <div className="text-xs text-[var(--vx-text-muted)]">
                  Default: {p.default_language} • Updated {new Date(p.updated_at).toLocaleDateString()}
                </div>
              </div>
              <Badge tone={p.is_public ? 'green' : 'neutral'}>
                {p.is_public ? 'Public' : 'Private'}
              </Badge>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

export function FriendsPage() {
  return (
    <AuthGateCard
      title="Friends & Group Streaks"
      description="Manage friend requests, online presence, shared streak groups, user blocking, and abuse reporting."
      icon={Users}
      phaseNote="Multiplayer Route (Phase 7)"
    />
  );
}

export function RoomsPage() {
  return (
    <AuthGateCard
      title="Multiplayer Coding Rooms"
      description="Create private chess-style coding rooms, share 8-character invite codes, configure match modes, and race friends."
      icon={Swords}
      phaseNote="Multiplayer Route (Phase 7)"
    />
  );
}

export function ActiveRoomPage() {
  const { roomId } = useParams();
  return (
    <AuthGateCard
      title={`Coding Room: ${roomId ?? 'Lobby'}`}
      description="Synchronized countdown timer, independent participant editors, live submission status, and server-verified standings."
      icon={Swords}
      phaseNote="Realtime Match Room (Phase 7)"
    />
  );
}

export function MatchesPage() {
  return (
    <AuthGateCard
      title="Competition & Match History"
      description="Review past 1v1 duels, tournament placements, verdicts, and Elo rating deltas."
      icon={History}
      phaseNote="Authenticated Route (Phase 6–7)"
    />
  );
}

export function NotificationsPage() {
  return (
    <AuthGateCard
      title="Notifications"
      description="Receive friend requests, room invitations, campaign milestones, and streak reminders."
      icon={Bell}
      phaseNote="Authenticated Route (Phase 5–7)"
    />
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
