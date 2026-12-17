import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bell, FolderGit2, History, LayoutDashboard, Lock, Settings, Swords, User, Users } from 'lucide-react';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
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
            Supabase Authentication connects in Phase 5. Guest coding, local project autosave, and
            ZIP downloads are already active in the Online IDE with zero registration required.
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
  return (
    <AuthGateCard
      title="Developer Dashboard"
      description="View recent cloud projects, active timezone-aware coding streaks, daily challenges, and friend invitations once signed in."
      icon={LayoutDashboard}
      phaseNote="Authenticated Route (Phase 5)"
    />
  );
}

export function ProfilePage() {
  return (
    <AuthGateCard
      title="Personal Profile"
      description="Manage your public username, biography, programming interests, avatar, and statistic privacy toggles."
      icon={User}
      phaseNote="Authenticated Route (Phase 5)"
    />
  );
}

export function ProjectsPage() {
  return (
    <AuthGateCard
      title="Saved Cloud Projects"
      description="Sync private-by-default multi-file projects across devices, manage versions, and toggle revocable share links."
      icon={FolderGit2}
      phaseNote="Authenticated Route (Phase 5)"
    />
  );
}

export function FriendsPage() {
  return (
    <AuthGateCard
      title="Friends & Group Streaks"
      description="Manage friend requests, online presence, shared streak groups, user blocking, and abuse reporting."
      icon={Users}
      phaseNote="Authenticated Route (Phase 7)"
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
  const [byok, setByok] = React.useState(() => loadByokConfig());

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta
        title="Settings — VEXORA"
        description="Configure VEXORA theme, accessibility preferences, and local workspace settings."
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

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--vx-border)]">
          <div>
            <div className="text-sm font-medium text-[var(--vx-text)]">AI Assistant Key (BYOK)</div>
            <p className="text-xs text-[var(--vx-text-muted)] m-0">
              {byok
                ? `Configured ${byok.provider} key (${maskApiKey(byok.apiKey)}) stored in ${byok.storageMode}Storage.`
                : 'No personal AI API key saved in this browser. Configure one in the IDE AI tab.'}
            </p>
          </div>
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
      </Panel>
    </div>
  );
}
