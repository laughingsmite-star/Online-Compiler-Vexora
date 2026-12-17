import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Compass, Copy, Eye, Flame, GitFork, Globe, Play, Share2, Users } from 'lucide-react';
import { getLanguageDefinition, type LanguageId } from '@vexora/shared';
import { useAuth } from '@/context/AuthContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/supabaseClient';
import { executeCode } from '@/lib/execution/executionManager';
import { loadWorkspace, saveWorkspace } from '@/lib/workspaceStore';
import { trackAnalyticsEvent } from '@/lib/analytics';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

interface SharedProjectCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  created_at: string;
  view_count: number;
}

export function ExplorePage() {
  const [shares, setShares] = useState<SharedProjectCard[]>([]);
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
        .from('shared_projects')
        .select('id, slug, title, summary, created_at, view_count')
        .eq('is_revoked', false)
        .order('created_at', { ascending: false })
        .limit(24);
      if (!cancelled) {
        setShares((data as SharedProjectCard[] | null) ?? []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Explore Public Projects — VEXORA"
        description="Discover explicitly opt-in shared programs and interactive algorithm visualizations on VEXORA."
        canonicalPath="/explore"
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="cyan">Opt-In Public Shares Only</Badge>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Explore Shared Projects
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Projects remain private by default. Only non-revoked projects explicitly shared by their owners appear here.
          </p>
        </div>
        <Link
          to="/playground"
          className="px-4 py-2 rounded-[var(--vx-radius-sm)] bg-[var(--vx-violet)] text-white text-xs font-medium no-underline hover:opacity-90"
        >
          Create in Playground
        </Link>
      </div>

      {!isSupabaseConfigured ? (
        <Panel className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--vx-cyan)]" aria-hidden="true" />
            <h2 className="text-base font-semibold m-0">Community Shares Require Supabase</h2>
          </div>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Connect Supabase to browse live user-shared projects. Meanwhile, you can explore VEXORA&apos;s interactive algorithm visualizations and learning paths directly:
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/visualizer" className="text-xs text-[var(--vx-cyan)] hover:underline">
              Open Code Visualizer →
            </Link>
            <Link to="/learn" className="text-xs text-[var(--vx-violet)] hover:underline">
              Open Interactive Learning Paths →
            </Link>
          </div>
        </Panel>
      ) : loading ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">Loading public shares…</Panel>
      ) : shares.length === 0 ? (
        <Panel className="p-6 text-sm text-[var(--vx-text-muted)]">
          No public projects shared yet. Save a project in <Link to="/projects" className="text-[var(--vx-cyan)] underline">/projects</Link> and explicitly click &quot;Share Publicly&quot; to publish it here.
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shares.map((s) => (
            <Panel key={s.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge tone="green">Public Share</Badge>
                <span className="text-[11px] font-mono text-[var(--vx-text-dim)]">{s.view_count} views</span>
              </div>
              <h2 className="text-base font-semibold m-0">{s.title}</h2>
              {s.summary && <p className="text-xs text-[var(--vx-text-muted)] m-0">{s.summary}</p>}
              <Link to={`/p/${s.slug}`} className="inline-block text-xs font-medium text-[var(--vx-cyan)] hover:underline no-underline">
                Inspect &amp; Fork →
              </Link>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

interface LoadedSharedProject {
  id: string;
  project_id: string;
  slug: string;
  title: string;
  summary: string;
  created_at: string;
}

interface SharedFileRow {
  path: string;
  language: string;
  content: string;
  is_folder: boolean;
}

export function SharedProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [share, setShare] = useState<LoadedSharedProject | null>(null);
  const [files, setFiles] = useState<SharedFileRow[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [runOutput, setRunOutput] = useState<string>('');
  const [forkStatus, setForkStatus] = useState<string>('');

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !projectId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data: shareRow } = await supabase
        .from('shared_projects')
        .select('id, project_id, slug, title, summary, created_at')
        .or(`slug.eq.${projectId},project_id.eq.${projectId}`)
        .eq('is_revoked', false)
        .maybeSingle();

      if (!cancelled && shareRow) {
        setShare(shareRow as LoadedSharedProject);
        const { data: fileRows } = await supabase
          .from('project_files')
          .select('path, language, content, is_folder')
          .eq('project_id', shareRow.project_id)
          .order('path', { ascending: true });
        if (!cancelled && fileRows) {
          const loaded = (fileRows as SharedFileRow[]).filter((f) => !f.is_folder);
          setFiles(loaded);
          setSelectedPath(loaded[0]?.path ?? '');
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleRunSharedFile = async () => {
    if (!activeFile) return;
    const res = await executeCode({
      executionId: `share-run-${Date.now()}`,
      language: activeFile.language as LanguageId,
      entryFile: activeFile.path,
      files: files.map((f) => ({ path: f.path, content: f.content })),
      stdin: '',
      mode: 'run',
    });
    setRunOutput(res.status === 'ok' ? res.stdout || '(completed with no output)' : res.stderr || res.unavailableReason || 'Execution error');
  };

  const handleForkToPlayground = async () => {
    if (!share || files.length === 0) return;
    const ws = await loadWorkspace();
    const now = Date.now();
    const forkedNodes = files.map((f, idx) => ({
      id: `fork-${now}-${idx}`,
      path: f.path,
      name: f.path.split('/').pop() ?? f.path,
      kind: 'file' as const,
      language: getLanguageDefinition(f.language as LanguageId).id,
      content: f.content,
      updatedAt: now,
    }));
    await saveWorkspace({
      ...ws,
      projectName: `${share.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-fork`,
      nodes: forkedNodes,
      openTabPaths: forkedNodes.map((n) => n.path),
      activeFilePath: forkedNodes[0]?.path ?? null,
    });
    void trackAnalyticsEvent('project_forked', `/p/${share.slug}`, { slug: share.slug }, session?.access_token);
    setForkStatus('Forked into your Playground workspace!');
    navigate('/playground');
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <PageMeta title={`Shared Project — VEXORA`} description="Public shared VEXORA project view." />
        <Panel className="p-8 space-y-3">
          <Badge tone="amber">Backend Not Configured</Badge>
          <h1 className="text-xl font-bold m-0">Shared Project: {projectId}</h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Configure Supabase to load opt-in shared projects at <code>/p/:projectId</code>. Private projects are never exposed.
          </p>
        </Panel>
      </div>
    );
  }

  if (loading) {
    return <div className="max-w-4xl mx-auto px-4 py-12 text-sm text-[var(--vx-text-muted)]">Loading shared project…</div>;
  }

  if (!share) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <PageMeta title="Project Unavailable — VEXORA" description="This shared project link is private, missing, or revoked." />
        <Panel className="p-8 space-y-4">
          <Badge tone="red">Link Unavailable or Revoked</Badge>
          <h1 className="text-2xl font-bold m-0">Shared Project Not Accessible</h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Either this link does not exist or its owner has revoked public access.
          </p>
          <Link to="/explore" className="inline-block text-xs text-[var(--vx-cyan)] hover:underline">
            Browse Public Shares →
          </Link>
        </Panel>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title={`${share.title} — Shared Project | VEXORA`}
        description={share.summary || 'View, run, and fork this shared project on VEXORA.'}
        canonicalPath={`/p/${share.slug}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="green">Explicitly Shared · Forkable</Badge>
          <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
            {share.title}
          </h1>
          {share.summary && <p className="text-sm text-[var(--vx-text-muted)] m-0">{share.summary}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void handleRunSharedFile()}>
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run in Browser</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => void handleForkToPlayground()}>
            <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fork into Playground</span>
          </Button>
        </div>
      </div>
      {forkStatus && <p className="text-xs text-[var(--vx-green)] m-0">{forkStatus}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel className="lg:col-span-3 p-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)]">Files</div>
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedPath(f.path)}
              className={`w-full text-left px-3 py-2 rounded text-xs font-mono border cursor-pointer ${
                activeFile?.path === f.path
                  ? 'bg-[var(--vx-violet)]/15 border-[var(--vx-violet)] text-[var(--vx-text)]'
                  : 'bg-[var(--vx-surface-2)] border-[var(--vx-border)] text-[var(--vx-text-muted)]'
              }`}
            >
              {f.path}
            </button>
          ))}
        </Panel>

        <Panel className="lg:col-span-9 overflow-hidden">
          <div className="px-4 py-2 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex items-center justify-between text-xs font-mono">
            <span>{activeFile?.path ?? 'No files'}</span>
            <Badge tone="neutral">{activeFile?.language ?? 'text'}</Badge>
          </div>
          <pre className="p-4 m-0 font-mono text-xs bg-[var(--vx-bg)] text-[var(--vx-text)] overflow-x-auto max-h-[28rem]">
            {activeFile?.content ?? ''}
          </pre>
          {runOutput && (
            <div className="p-4 border-t border-[var(--vx-border)] bg-[var(--vx-surface-2)] text-xs font-mono">
              <div className="text-[10px] uppercase text-[var(--vx-text-subtle)] font-sans mb-1">Output</div>
              <pre className="m-0 text-[var(--vx-cyan)] whitespace-pre-wrap">{runOutput}</pre>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

interface CampaignRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  rewards: { xp?: number; badge?: string } | null;
}

export function CommunityPage() {
  const { profile } = useAuth();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('campaigns')
        .select('id, slug, title, description, starts_at, ends_at, rewards')
        .order('starts_at', { ascending: false })
        .limit(12);
      if (!cancelled) {
        setCampaigns((data as CampaignRow[] | null) ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const referralUrl =
    typeof window !== 'undefined' && profile?.username
      ? `${window.location.origin}/?ref=${encodeURIComponent(profile.username)}`
      : '';

  const copyReferral = async () => {
    if (!referralUrl) return;
    await navigator.clipboard?.writeText(referralUrl);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Developer Community & Campaigns — VEXORA"
        description="Join VEXORA learning campaigns, share algorithm visualizations, and invite friends."
        canonicalPath="/community"
      />
      <div>
        <Badge tone="violet">Community &amp; Campaigns</Badge>
        <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
          VEXORA Community
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] m-0">
          Seasonal learning campaigns, open visualizations, and ethical developer referrals.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Panel className="p-5 space-y-2">
          <Eye className="w-5 h-5 text-[var(--vx-cyan)]" aria-hidden="true" />
          <h2 className="text-base font-semibold m-0">Visualizer Showcase</h2>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Watch sorting, recursion trees, and call frames execute step by step.
          </p>
          <Link to="/visualizer" className="text-xs text-[var(--vx-cyan)] hover:underline no-underline">
            Launch Visualizer →
          </Link>
        </Panel>

        <Panel className="p-5 space-y-2">
          <Globe className="w-5 h-5 text-[var(--vx-violet)]" aria-hidden="true" />
          <h2 className="text-base font-semibold m-0">Public Project Directory</h2>
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Inspect opt-in public projects and fork them cleanly into your IDE.
          </p>
          <Link to="/explore" className="text-xs text-[var(--vx-violet)] hover:underline no-underline">
            Browse /explore →
          </Link>
        </Panel>

        <Panel className="p-5 space-y-2">
          <Users className="w-5 h-5 text-[var(--vx-green)]" aria-hidden="true" />
          <h2 className="text-base font-semibold m-0">Invite Friends</h2>
          {referralUrl ? (
            <>
              <p className="text-xs text-[var(--vx-text-muted)] m-0">
                Share your personal referral link (self-referrals blocked server-side):
              </p>
              <div className="flex items-center gap-2">
                <code className="text-[11px] truncate flex-1 bg-[var(--vx-bg)] px-2 py-1 rounded border border-[var(--vx-border)]">
                  {referralUrl}
                </code>
                <Button size="sm" variant="secondary" onClick={() => void copyReferral()}>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--vx-text-muted)] m-0">
              Sign in to generate your referral invite link, or head straight into <Link to="/rooms" className="text-[var(--vx-cyan)] underline">Multiplayer Rooms</Link>.
            </p>
          )}
        </Panel>
      </div>

      <Panel className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-[var(--vx-amber)]" aria-hidden="true" />
          <h2 className="text-lg font-semibold m-0">Active &amp; Upcoming Campaigns</h2>
        </div>
        {!isSupabaseConfigured ? (
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            Connect Supabase to track campaign participation and digital achievement rewards (`7 Days of Python`, `30 Days of Algorithms`). Meanwhile, start any track in{' '}
            <Link to="/learn" className="text-[var(--vx-cyan)] underline">
              /learn
            </Link>
            .
          </p>
        ) : campaigns.length === 0 ? (
          <p className="text-xs text-[var(--vx-text-muted)] m-0">
            No campaigns seeded yet. Run migration <code>202612170004_seed_campaigns_and_lessons.sql</code>.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((c) => (
              <div key={c.id} className="p-4 rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{c.title}</span>
                  {c.rewards?.badge && <Badge tone="violet">{c.rewards.badge}</Badge>}
                </div>
                <p className="text-xs text-[var(--vx-text-muted)] m-0">{c.description}</p>
                <div className="text-[11px] font-mono text-[var(--vx-text-dim)] flex items-center gap-2">
                  <Share2 className="w-3 h-3" aria-hidden="true" />
                  <span>{c.rewards?.xp ?? 0} XP digital milestone</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
