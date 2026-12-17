import type { Hono } from 'hono';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  calculateEloUpdate,
  calculateLevelFromXp,
  computeStreakUpdate,
  getLocalDateInTimezone,
  type JudgeRequest,
  type JudgeResponse,
  type RoomMode,
  type RoomSyncState,
  type StreakState,
} from '@vexora/shared';

export interface CompetitiveEnv {
  SANDBOX_URL?: string;
  SANDBOX_HMAC_SECRET?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

const submissionCooldowns = new Map<string, number>();

async function signPayload(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function authenticateBearer(
  admin: SupabaseClient,
  authHeader: string | undefined
): Promise<{ userId: string } | null> {
  const token = (authHeader ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return { userId: data.user.id };
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

async function runServerJudge(
  admin: SupabaseClient,
  env: CompetitiveEnv,
  userId: string,
  req: JudgeRequest
): Promise<{ status: number; body: JudgeResponse }> {
  const sandboxUrl = env.SANDBOX_URL?.replace(/\/$/, '');
  if (!sandboxUrl) {
    return {
      status: 503,
      body: {
        verdict: 'unavailable',
        passedCount: 0,
        totalCount: 0,
        runtimeMs: 0,
        message: 'Server judge sandbox is not configured.',
      },
    };
  }

  const { data: problem } = await admin
    .from('problems')
    .select('id, time_limit_ms, supported_languages')
    .eq('id', req.problemId)
    .maybeSingle();

  if (!problem) {
    return {
      status: 404,
      body: {
        verdict: 'unavailable',
        passedCount: 0,
        totalCount: 0,
        runtimeMs: 0,
        message: 'Problem not found.',
      },
    };
  }

  const { data: testCases } = await admin
    .from('problem_test_cases')
    .select('input, expected_output, order_index')
    .eq('problem_id', req.problemId)
    .order('order_index', { ascending: true });

  const cases = (testCases ?? []).map((tc) => ({
    input: String(tc.input),
    expectedOutput: String(tc.expected_output),
  }));

  const payload = JSON.stringify({
    language: req.language,
    sourceCode: req.sourceCode,
    timeLimitMs: Number(problem.time_limit_ms ?? 2000),
    testCases: cases,
  });

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (env.SANDBOX_HMAC_SECRET) {
    headers['x-vexora-signature'] = await signPayload(env.SANDBOX_HMAC_SECRET, payload);
  }

  const judgeRes = await fetch(`${sandboxUrl}/judge`, {
    method: 'POST',
    headers,
    body: payload,
    signal: AbortSignal.timeout(20_000),
  });

  const judgeJson = (await judgeRes.json()) as JudgeResponse;
  const { data: inserted } = await admin
    .from('submissions')
    .insert({
      user_id: userId,
      problem_id: req.problemId,
      match_id: req.matchId ?? null,
      contest_id: req.contestId ?? null,
      language: req.language,
      source_code: req.sourceCode,
      verdict: judgeJson.verdict === 'unavailable' ? 'runtime_error' : judgeJson.verdict,
      runtime_ms: judgeJson.runtimeMs,
      passed_count: judgeJson.passedCount,
      total_count: judgeJson.totalCount,
    })
    .select('id')
    .single();

  if (judgeJson.verdict === 'accepted') {
    const { data: prefs } = await admin
      .from('user_preferences')
      .select('timezone')
      .eq('user_id', userId)
      .maybeSingle();
    const tz = (prefs?.timezone as string | undefined) || 'UTC';
    const today = getLocalDateInTimezone(Date.now(), tz);

    const { error: contribErr } = await admin.from('contributions').insert({
      user_id: userId,
      activity_date: today,
      category: 'submission',
      source_ref: `problem:${req.problemId}`,
      points: 3,
    });
    if (!contribErr) {
      const { data: streakRow } = await admin
        .from('streaks')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      const prev: StreakState = {
        currentStreak: Number(streakRow?.current_streak ?? 0),
        longestStreak: Number(streakRow?.longest_streak ?? 0),
        lastActiveDate: (streakRow?.last_active_date as string | null) ?? null,
        timezone: tz,
        freezeTokens: Number(streakRow?.freeze_tokens ?? 1),
      };
      const next = computeStreakUpdate(prev, today);
      await admin.from('streaks').upsert({
        user_id: userId,
        current_streak: next.currentStreak,
        longest_streak: next.longestStreak,
        last_active_date: next.lastActiveDate,
        timezone: tz,
        freeze_tokens: next.freezeTokens,
        updated_at: new Date().toISOString(),
      });

      const { data: prof } = await admin
        .from('profiles')
        .select('xp')
        .eq('id', userId)
        .maybeSingle();
      const nextXp = Number(prof?.xp ?? 0) + 30;
      const { level } = calculateLevelFromXp(nextXp);
      await admin.from('profiles').update({ xp: nextXp, level }).eq('id', userId);
    }
  }

  return {
    status: 200,
    body: {
      ...judgeJson,
      submissionId: inserted?.id as string | undefined,
    },
  };
}

export function registerCompetitiveRoutes(app: Hono<{ Bindings: CompetitiveEnv }>) {
  app.post('/api/judge', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json(
        {
          verdict: 'unavailable',
          passedCount: 0,
          totalCount: 0,
          runtimeMs: 0,
          message: 'Server judging requires Supabase & Sandbox configuration.',
        },
        503
      );
    }

    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) {
      return c.json({ error: 'Authentication required to submit to server judge.' }, 401);
    }

    const body = (await c.req.json().catch(() => null)) as Partial<JudgeRequest> | null;
    if (!body?.problemId || !body?.language || !body?.sourceCode) {
      return c.json({ error: 'problemId, language, and sourceCode are required.' }, 400);
    }
    if (body.sourceCode.length > 64 * 1024) {
      return c.json({ error: 'Source code exceeds 64 KB limit.' }, 400);
    }

    const cooldownKey = `${auth.userId}:${body.problemId}`;
    const lastTs = submissionCooldowns.get(cooldownKey) ?? 0;
    if (Date.now() - lastTs < 5000) {
      return c.json({ error: 'Please wait 5 seconds between judge submissions.' }, 429);
    }
    submissionCooldowns.set(cooldownKey, Date.now());

    const res = await runServerJudge(admin, c.env, auth.userId, body as JudgeRequest);
    return c.json(res.body, res.status as 200 | 404 | 503);
  });

  app.post('/api/rooms', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Multiplayer rooms require Supabase configuration.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      mode?: RoomMode;
      durationMinutes?: number;
      problemId?: string;
    };
    const mode: RoomMode =
      body.mode === '1v1' || body.mode === 'tournament' || body.mode === 'team' || body.mode === 'race'
        ? body.mode
        : '1v1';
    const code = generateRoomCode();
    const { data: room, error } = await admin
      .from('rooms')
      .insert({
        code,
        host_id: auth.userId,
        mode,
        status: 'lobby',
        settings: {
          durationMinutes: Math.min(90, Math.max(5, Number(body.durationMinutes ?? 15))),
          problemId: body.problemId ?? null,
        },
      })
      .select('*')
      .single();

    if (error || !room) {
      return c.json({ error: error?.message ?? 'Failed to create room.' }, 500);
    }

    await admin.from('room_members').insert({
      room_id: room.id,
      user_id: auth.userId,
      is_ready: true,
    });

    return c.json({ roomId: room.id, code: room.code, mode: room.mode });
  });

  app.post('/api/rooms/join', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Multiplayer rooms require Supabase configuration.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const body = (await c.req.json().catch(() => null)) as { code?: string } | null;
    const code = body?.code?.trim().toUpperCase();
    if (!code) return c.json({ error: 'Room invite code is required.' }, 400);

    const { data: room } = await admin
      .from('rooms')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (!room) return c.json({ error: 'Room not found.' }, 404);
    if (room.status === 'completed' || room.status === 'cancelled') {
      return c.json({ error: 'This room has already ended.' }, 400);
    }

    const { data: blocked } = await admin
      .from('user_blocks')
      .select('blocker_id')
      .or(
        `and(blocker_id.eq.${room.host_id},blocked_id.eq.${auth.userId}),and(blocker_id.eq.${auth.userId},blocked_id.eq.${room.host_id})`
      )
      .maybeSingle();
    if (blocked) {
      return c.json({ error: 'Cannot join this room due to user block settings.' }, 403);
    }

    await admin.from('room_members').upsert({
      room_id: room.id,
      user_id: auth.userId,
      is_ready: false,
    });

    return c.json({ roomId: room.id, code: room.code });
  });

  app.get('/api/rooms/:roomId', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Supabase unconfigured.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const roomId = c.req.param('roomId');
    const { data: room } = await admin.from('rooms').select('*').eq('id', roomId).maybeSingle();
    if (!room) return c.json({ error: 'Room not found.' }, 404);

    const { data: members } = await admin
      .from('room_members')
      .select('user_id, team, is_ready, profiles(username, competitive_rating)')
      .eq('room_id', roomId);

    const isMember = (members ?? []).some((m) => m.user_id === auth.userId);
    if (!isMember) return c.json({ error: 'Forbidden.' }, 403);

    const { data: match } = await admin
      .from('matches')
      .select('*')
      .eq('room_id', roomId)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const sync: RoomSyncState = {
      roomId: room.id as string,
      code: room.code as string,
      hostId: room.host_id as string,
      mode: room.mode as RoomMode,
      status: room.status as RoomSyncState['status'],
      problemId: (match?.problem_id as string | undefined) ?? null,
      matchId: (match?.id as string | undefined) ?? null,
      startedAt: (match?.started_at as string | undefined) ?? null,
      endsAt: (match?.ends_at as string | undefined) ?? null,
      winnerId: (match?.winner_id as string | undefined) ?? null,
      members: (members ?? []).map((m) => {
        const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        return {
          userId: m.user_id as string,
          username: (prof as { username?: string } | null)?.username ?? 'player',
          rating: Number((prof as { competitive_rating?: number } | null)?.competitive_rating ?? 1200),
          team: m.team as string | null,
          isReady: Boolean(m.is_ready),
        };
      }),
    };

    return c.json(sync);
  });

  app.post('/api/rooms/:roomId/ready', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Supabase unconfigured.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const roomId = c.req.param('roomId');
    const body = (await c.req.json().catch(() => ({}))) as { isReady?: boolean };
    await admin
      .from('room_members')
      .update({ is_ready: Boolean(body.isReady) })
      .eq('room_id', roomId)
      .eq('user_id', auth.userId);

    return c.json({ ok: true, isReady: Boolean(body.isReady) });
  });

  app.post('/api/rooms/:roomId/start', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Supabase unconfigured.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const roomId = c.req.param('roomId');
    const { data: room } = await admin.from('rooms').select('*').eq('id', roomId).maybeSingle();
    if (!room) return c.json({ error: 'Room not found.' }, 404);
    if (room.host_id !== auth.userId) {
      return c.json({ error: 'Only the room host can start the match.' }, 403);
    }

    const { data: problems } = await admin
      .from('problems')
      .select('id')
      .eq('is_published', true)
      .limit(10);
    const chosenProblemId =
      (room.settings as { problemId?: string } | null)?.problemId ||
      problems?.[Math.floor(Math.random() * (problems?.length ?? 1))]?.id;

    if (!chosenProblemId) {
      return c.json({ error: 'No published problems available to start match.' }, 400);
    }

    const durationMin = Number((room.settings as { durationMinutes?: number } | null)?.durationMinutes ?? 15);
    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + durationMin * 60_000);

    const { data: match, error } = await admin
      .from('matches')
      .insert({
        room_id: roomId,
        problem_id: chosenProblemId,
        status: 'active',
        started_at: startedAt.toISOString(),
        ends_at: endsAt.toISOString(),
      })
      .select('*')
      .single();

    if (error || !match) {
      return c.json({ error: error?.message ?? 'Failed to start match.' }, 500);
    }

    await admin.from('rooms').update({ status: 'in_progress' }).eq('id', roomId);
    await admin.from('match_events').insert({
      match_id: match.id,
      user_id: auth.userId,
      event_type: 'match_started',
      payload: { problemId: chosenProblemId, endsAt: endsAt.toISOString() },
    });

    return c.json({
      matchId: match.id,
      problemId: chosenProblemId,
      startedAt: startedAt.toISOString(),
      endsAt: endsAt.toISOString(),
    });
  });

  app.post('/api/rooms/:roomId/submit', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Supabase unconfigured.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const auth = await authenticateBearer(admin, c.req.header('authorization'));
    if (!auth) return c.json({ error: 'Authentication required.' }, 401);

    const roomId = c.req.param('roomId');
    const body = (await c.req.json().catch(() => null)) as {
      language?: JudgeRequest['language'];
      sourceCode?: string;
    } | null;

    if (!body?.language || !body?.sourceCode) {
      return c.json({ error: 'language and sourceCode are required.' }, 400);
    }

    const { data: match } = await admin
      .from('matches')
      .select('*')
      .eq('room_id', roomId)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!match) return c.json({ error: 'No active match in this room.' }, 400);
    if (Date.now() > Date.parse(String(match.ends_at))) {
      await admin.from('matches').update({ status: 'finished' }).eq('id', match.id);
      await admin.from('rooms').update({ status: 'completed' }).eq('id', roomId);
      return c.json({ error: 'Match timer has expired.' }, 400);
    }

    const judgeOut = await runServerJudge(admin, c.env, auth.userId, {
      problemId: match.problem_id as string,
      language: body.language,
      sourceCode: body.sourceCode,
      matchId: match.id as string,
    });

    await admin.from('match_events').insert({
      match_id: match.id,
      user_id: auth.userId,
      event_type: 'submission',
      payload: {
        verdict: judgeOut.body.verdict,
        passedCount: judgeOut.body.passedCount,
        totalCount: judgeOut.body.totalCount,
      },
    });

    let matchFinished = false;
    if (judgeOut.body.verdict === 'accepted' && !match.winner_id) {
      matchFinished = true;
      await admin
        .from('matches')
        .update({ status: 'finished', winner_id: auth.userId })
        .eq('id', match.id);
      await admin.from('rooms').update({ status: 'completed' }).eq('id', roomId);

      // Update 1v1 Elo ratings if there are exactly 2 members
      const { data: members } = await admin
        .from('room_members')
        .select('user_id')
        .eq('room_id', roomId);
      if (members && members.length === 2) {
        const opponent = members.find((m) => m.user_id !== auth.userId);
        if (opponent) {
          const { data: profs } = await admin
            .from('profiles')
            .select('id, competitive_rating, rating_deviation')
            .in('id', [auth.userId, opponent.user_id as string]);
          const winProf = profs?.find((p) => p.id === auth.userId);
          const oppProf = profs?.find((p) => p.id === opponent.user_id);
          if (winProf && oppProf) {
            const elo = calculateEloUpdate({
              ratingA: Number(winProf.competitive_rating),
              ratingB: Number(oppProf.competitive_rating),
              scoreA: 1,
              rdA: Number(winProf.rating_deviation ?? 200),
              rdB: Number(oppProf.rating_deviation ?? 200),
            });
            await admin
              .from('profiles')
              .update({ competitive_rating: elo.newRatingA })
              .eq('id', auth.userId);
            await admin
              .from('profiles')
              .update({ competitive_rating: elo.newRatingB })
              .eq('id', opponent.user_id);
          }
        }
      }
    }

    return c.json({
      ...judgeOut.body,
      matchFinished,
      winnerId: matchFinished ? auth.userId : match.winner_id,
    });
  });
}
