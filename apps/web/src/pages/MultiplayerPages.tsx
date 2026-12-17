import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { Copy, Play, ShieldAlert, Swords, Trophy, UserPlus, Users } from 'lucide-react';
import {
  ALL_LANGUAGES,
  getLanguageDefinition,
  type LanguageId,
  type RealtimePresenceUser,
  type RoomMode,
  type RoomSyncState,
} from '@vexora/shared';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/supabaseClient';
import { createSupabaseRealtimeTransport } from '@/lib/realtime/supabaseTransport';
import { HAS_CONFIGURED_API } from '@/lib/execution/executionManager';
import { configureMonacoLocal } from '@/lib/monacoSetup';
import { Badge, Button, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

configureMonacoLocal();

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const transport = createSupabaseRealtimeTransport();

export function FriendsPage() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ id: string; username: string; competitive_rating: number }>>([]);
  const [friends, setFriends] = useState<Array<{ id: string; username: string; competitive_rating: number }>>([]);
  const [requests, setRequests] = useState<Array<{ id: string; sender_id: string; senderName: string }>>([]);
  const [groupName, setGroupName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refreshSocial = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;

    const { data: reqRows } = await supabase
      .from('friend_requests')
      .select('id, sender_id, profiles!friend_requests_sender_id_fkey(username)')
      .eq('receiver_id', user.id)
      .eq('status', 'pending');

    if (reqRows) {
      setRequests(
        reqRows.map((r) => {
          const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
          return {
            id: String(r.id),
            sender_id: String(r.sender_id),
            senderName: (prof as { username?: string } | null)?.username ?? 'user',
          };
        })
      );
    }

    const { data: friendRows } = await supabase
      .from('friends')
      .select('friend_id, profiles!friends_friend_id_fkey(id, username, competitive_rating)')
      .eq('user_id', user.id);

    if (friendRows) {
      setFriends(
        friendRows.map((r) => {
          const prof = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as {
            id: string;
            username: string;
            competitive_rating: number;
          };
          return prof;
        })
      );
    }
  }, [user]);

  useEffect(() => {
    void refreshSocial();
  }, [refreshSocial]);

  if (!isSupabaseConfigured || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <PageMeta title="Friends & Group Streaks — VEXORA" description="Connect with friends, track group streaks, and send multiplayer room invites." />
        <Panel className="p-8 space-y-4">
          <Badge tone="amber">Friends &amp; Presence</Badge>
          <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
            Friends &amp; Group Streaks
          </h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            {isSupabaseConfigured
              ? 'Sign in to search developers, manage friend requests, create group streaks, and block/report abuse.'
              : 'Connect Supabase (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) and sign in to enable friends, online presence, and group streaks.'}
          </p>
        </Panel>
      </div>
    );
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !searchTerm.trim()) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, username, competitive_rating')
      .ilike('username', `%${searchTerm.trim()}%`)
      .eq('is_public', true)
      .limit(10);
    setSearchResults((data as Array<{ id: string; username: string; competitive_rating: number }>) ?? []);
  }

  async function sendRequest(receiverId: string) {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    const { error } = await supabase.from('friend_requests').insert({
      sender_id: user.id,
      receiver_id: receiverId,
      status: 'pending',
    });
    setStatusMsg(error ? error.message : 'Friend request sent.');
  }

  async function respondRequest(reqId: string, accept: boolean) {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase
      .from('friend_requests')
      .update({ status: accept ? 'accepted' : 'rejected', responded_at: new Date().toISOString() })
      .eq('id', reqId);
    await refreshSocial();
  }

  async function createStreakGroup(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user || !groupName.trim()) return;
    const inviteCode = Math.random().toString(36).slice(2, 10).toUpperCase();
    const { data: grp, error } = await supabase
      .from('streak_groups')
      .insert({ name: groupName.trim(), owner_id: user.id, invite_code: inviteCode })
      .select('id, invite_code')
      .single();
    if (error || !grp) {
      setStatusMsg(error?.message ?? 'Failed to create streak group.');
      return;
    }
    await supabase.from('streak_group_members').insert({ group_id: grp.id, user_id: user.id });
    setGroupName('');
    setStatusMsg(`Created streak group with invite code ${grp.invite_code}.`);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta title="Friends & Group Streaks — VEXORA" description="Manage friends, streak groups, and safety controls." />
      <h1 className="text-2xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
        Friends &amp; Group Streaks
      </h1>
      {statusMsg && <Panel className="p-3 text-xs text-[var(--vx-cyan)]">{statusMsg}</Panel>}

      <Panel className="p-5 space-y-3">
        <h2 className="text-sm font-semibold m-0">Find Developers</h2>
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by username..."
            className="flex-1 px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
          />
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
        {searchResults.map((u) => (
          <div key={u.id} className="flex items-center justify-between py-2 border-t border-[var(--vx-border)] text-sm">
            <span>
              @{u.username} • Rating {u.competitive_rating}
            </span>
            {u.id !== user.id && (
              <Button size="sm" variant="secondary" onClick={() => void sendRequest(u.id)}>
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Friend</span>
              </Button>
            )}
          </div>
        ))}
      </Panel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel className="p-5 space-y-3">
          <h2 className="text-sm font-semibold m-0">Pending Friend Requests ({requests.length})</h2>
          {requests.length === 0 ? (
            <p className="text-xs text-[var(--vx-text-muted)] m-0">No pending requests.</p>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-xs py-1.5">
                <span>@{r.senderName}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="primary" onClick={() => void respondRequest(r.id, true)}>
                    Accept
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void respondRequest(r.id, false)}>
                    Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </Panel>

        <Panel className="p-5 space-y-3">
          <h2 className="text-sm font-semibold m-0">Create Friend Streak Group</h2>
          <form onSubmit={createStreakGroup} className="flex gap-2">
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Daily DP Squad"
              className="flex-1 px-3 py-1.5 text-xs rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
            />
            <Button type="submit" size="sm" variant="primary">
              Create
            </Button>
          </form>
        </Panel>
      </div>

      <Panel className="p-5 space-y-2">
        <h2 className="text-sm font-semibold m-0">Friends ({friends.length})</h2>
        {friends.length === 0 ? (
          <p className="text-xs text-[var(--vx-text-muted)] m-0">No friends added yet.</p>
        ) : (
          friends.map((f) => (
            <div key={f.id} className="flex items-center justify-between py-2 border-t border-[var(--vx-border)] text-sm">
              <Link to={`/u/${f.username}`} className="text-[var(--vx-cyan)] no-underline hover:underline">
                @{f.username}
              </Link>
              <Badge tone="neutral">Rating {f.competitive_rating}</Badge>
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}

export function RoomsPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<RoomMode>('1v1');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!HAS_CONFIGURED_API || !session?.access_token) {
      setErrorMsg('Sign in with a configured Supabase + Worker API backend to create live multiplayer rooms.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const res = await fetch(`${API_BASE}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ mode, durationMinutes }),
    });
    const data = (await res.json()) as { roomId?: string; error?: string };
    setBusy(false);
    if (data.roomId) navigate(`/rooms/${data.roomId}`);
    else setErrorMsg(data.error ?? 'Failed to create room.');
  }

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!HAS_CONFIGURED_API || !session?.access_token) {
      setErrorMsg('Sign in with a configured Supabase + Worker API backend to join rooms.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const res = await fetch(`${API_BASE}/api/rooms/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ code: joinCode.trim().toUpperCase() }),
    });
    const data = (await res.json()) as { roomId?: string; error?: string };
    setBusy(false);
    if (data.roomId) navigate(`/rooms/${data.roomId}`);
    else setErrorMsg(data.error ?? 'Failed to join room.');
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <PageMeta
        title="Multiplayer Coding Rooms — VEXORA"
        description="Chess-style private 1v1 duels, tournaments, team challenges, and synchronized coding races."
      />
      <div>
        <Badge tone="violet">Chess-Style Competitive Coding</Badge>
        <h1 className="text-3xl font-bold mt-2 mb-1" style={{ fontFamily: 'var(--vx-font-display)' }}>
          Multiplayer Coding Rooms
        </h1>
        <p className="text-sm text-[var(--vx-text-muted)] m-0">
          Create private invite rooms, ready up in the lobby, and race on server-authoritative
          timers with independent coding workspaces.
        </p>
      </div>

      {(!HAS_CONFIGURED_API || !session) && (
        <Panel className="p-4 flex items-start gap-2.5 text-xs text-[var(--vx-text-muted)]">
          <ShieldAlert className="w-4 h-4 shrink-0 text-[var(--vx-amber)] mt-0.5" aria-hidden="true" />
          <span>
            Live server-authoritative rooms require both <code>VITE_API_URL</code> and an
            authenticated Supabase session. When unconfigured, room creation cleanly reports
            unavailability rather than faking multiplayer state.
          </span>
        </Panel>
      )}

      {errorMsg && (
        <Panel className="p-3 border-red-500/40 bg-red-500/10 text-xs text-[var(--vx-red)]">
          {errorMsg}
        </Panel>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold m-0 flex items-center gap-2">
            <Swords className="w-4 h-4 text-[var(--vx-violet)]" aria-hidden="true" />
            Create Private Room
          </h2>
          <form onSubmit={handleCreateRoom} className="space-y-3">
            <label className="block text-xs text-[var(--vx-text-muted)]">
              Match Mode
              <select
                aria-label="Match mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as RoomMode)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
              >
                <option value="1v1">One-versus-One (1v1 Rated)</option>
                <option value="tournament">Friends Tournament</option>
                <option value="team">Team-versus-Team</option>
                <option value="race">Time-Limited Race</option>
              </select>
            </label>

            <label className="block text-xs text-[var(--vx-text-muted)]">
              Time Limit (Minutes)
              <input
                type="number"
                min={5}
                max={90}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
              />
            </label>

            <Button type="submit" variant="primary" disabled={busy}>
              Create Room
            </Button>
          </form>
        </Panel>

        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold m-0 flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
            Join with Invite Code
          </h2>
          <form onSubmit={handleJoinRoom} className="space-y-3">
            <label className="block text-xs text-[var(--vx-text-muted)]">
              8-Character Invite Code
              <input
                type="text"
                required
                placeholder="e.g. VX7K92AB"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono uppercase rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
              />
            </label>
            <Button type="submit" variant="secondary" disabled={busy}>
              Join Room
            </Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}

export function ActiveRoomPage() {
  const { roomId } = useParams();
  const { session, user, profile } = useAuth();
  const { resolvedTheme } = useTheme();
  const [room, setRoom] = useState<RoomSyncState | null>(null);
  const [presence, setPresence] = useState<RealtimePresenceUser[]>([]);
  const [language, setLanguage] = useState<LanguageId>('python');
  const [code, setCode] = useState(getLanguageDefinition('python').starterTemplate);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchRoom = React.useCallback(async () => {
    if (!roomId || !HAS_CONFIGURED_API || !session?.access_token) return;
    const res = await fetch(`${API_BASE}/api/rooms/${roomId}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      setRoom((await res.json()) as RoomSyncState);
    }
  }, [roomId, session?.access_token]);

  useEffect(() => {
    void fetchRoom();
  }, [fetchRoom]);

  useEffect(() => {
    if (!roomId || !user) return;
    const disconnect = transport.connectRoom(
      roomId,
      { userId: user.id, username: profile?.username ?? 'player' },
      () => {
        void fetchRoom();
      },
      setPresence
    );
    return disconnect;
  }, [roomId, user, profile?.username, fetchRoom]);

  useEffect(() => {
    if (!room?.endsAt || room.status !== 'in_progress') {
      setRemainingSec(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.parse(room.endsAt!) - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [room?.endsAt, room?.status]);

  if (!HAS_CONFIGURED_API || !session || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <PageMeta title="Multiplayer Room — VEXORA" description="Synchronized competitive coding room." />
        <Panel className="p-8 space-y-3">
          <Badge tone="amber">Room Unavailable</Badge>
          <h1 className="text-2xl font-bold m-0">Coding Room: {roomId}</h1>
          <p className="text-sm text-[var(--vx-text-muted)] m-0">
            Sign in with a configured API backend (`VITE_API_URL`) to enter this room.
          </p>
        </Panel>
      </div>
    );
  }

  const isHost = room?.hostId === user.id;
  const selfMember = room?.members.find((m) => m.userId === user.id);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-4">
      <PageMeta title={`Room ${room?.code ?? roomId} — VEXORA`} description="Live chess-style coding match." />

      <Panel className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <Badge tone="violet">{room?.mode ?? '1v1'}</Badge>
          <span className="font-mono text-sm font-bold text-[var(--vx-text)]">
            Code: {room?.code ?? '...'}
          </span>
          {room?.code && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => navigator.clipboard?.writeText(room.code)}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </Button>
          )}
          <Badge tone={room?.status === 'in_progress' ? 'green' : 'neutral'}>
            {room?.status ?? 'loading'}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          {remainingSec !== null && (
            <span className="font-mono text-base font-bold text-[var(--vx-cyan)]">
              {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, '0')}
            </span>
          )}
          {room?.status === 'lobby' && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await fetch(`${API_BASE}/api/rooms/${roomId}/ready`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({ isReady: !selfMember?.isReady }),
                  });
                  await transport.broadcastEvent(roomId!, {
                    type: 'member_ready',
                    roomId: roomId!,
                    userId: user.id,
                    isReady: !selfMember?.isReady,
                  });
                  await fetchRoom();
                }}
              >
                {selfMember?.isReady ? 'Unready' : 'Ready Up'}
              </Button>
              {isHost && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const res = await fetch(`${API_BASE}/api/rooms/${roomId}/start`, {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${session.access_token}` },
                    });
                    const data = (await res.json()) as {
                      matchId?: string;
                      problemId?: string;
                      endsAt?: string;
                      error?: string;
                    };
                    if (data.matchId && data.problemId && data.endsAt) {
                      await transport.broadcastEvent(roomId!, {
                        type: 'match_started',
                        roomId: roomId!,
                        matchId: data.matchId,
                        problemId: data.problemId,
                        endsAt: data.endsAt,
                      });
                      await fetchRoom();
                    } else {
                      setStatusMsg(data.error ?? 'Failed to start match.');
                    }
                  }}
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Start Match</span>
                </Button>
              )}
            </>
          )}
        </div>
      </Panel>

      {statusMsg && <Panel className="p-3 text-xs text-[var(--vx-cyan)]">{statusMsg}</Panel>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-4 p-4 space-y-3">
          <h2 className="text-sm font-semibold m-0">
            Participants ({room?.members.length ?? 0}) • Online ({presence.length})
          </h2>
          <div className="space-y-2">
            {(room?.members ?? []).map((m) => (
              <div
                key={m.userId}
                className="p-2.5 rounded bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--vx-text)]">@{m.username}</span>
                  <span className="ml-2 text-[var(--vx-text-subtle)]">({m.rating})</span>
                </div>
                <Badge tone={m.isReady ? 'green' : 'neutral'}>
                  {m.isReady ? 'Ready' : 'Waiting'}
                </Badge>
              </div>
            ))}
          </div>
          {room?.winnerId && (
            <div className="p-3 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--vx-amber)]" aria-hidden="true" />
              <span>
                Winner: @
                {room.members.find((m) => m.userId === room.winnerId)?.username ?? room.winnerId}
              </span>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-8 flex flex-col min-h-[60vh] overflow-hidden">
          <div className="px-3 py-2 border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)] flex items-center justify-between">
            <select
              aria-label="Room editor language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageId)}
              className="bg-[var(--vx-surface-1)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded px-2 py-1 text-xs"
            >
              {ALL_LANGUAGES.filter((l) => l.capabilities.execute || l.capabilities.compile).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            <Button
              size="sm"
              variant="primary"
              disabled={room?.status !== 'in_progress'}
              onClick={async () => {
                const res = await fetch(`${API_BASE}/api/rooms/${roomId}/submit`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({ language, sourceCode: code }),
                });
                const data = (await res.json()) as {
                  verdict?: string;
                  passedCount?: number;
                  totalCount?: number;
                  message?: string;
                  matchFinished?: boolean;
                  winnerId?: string | null;
                };
                setStatusMsg(data.message ?? data.verdict ?? 'Submitted.');
                if (data.matchFinished) {
                  await transport.broadcastEvent(roomId!, {
                    type: 'match_finished',
                    roomId: roomId!,
                    winnerId: data.winnerId ?? null,
                  });
                }
                await fetchRoom();
              }}
            >
              Submit Solution
            </Button>
          </div>
          <div className="flex-1 min-h-80">
            <Editor
              height="100%"
              language={getLanguageDefinition(language).monacoLanguage}
              value={code}
              theme={resolvedTheme === 'dark' ? 'vs-dark' : 'vs'}
              onChange={(v) => setCode(v ?? '')}
              options={{ fontSize: 14, fontFamily: 'JetBrains Mono, monospace', minimap: { enabled: false }, automaticLayout: true }}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
