import type { Hono } from 'hono';
import { createClient } from '@supabase/supabase-js';
import type { CompetitiveEnv } from './competitive.js';

const ALLOWED_ANALYTICS_EVENTS = new Set([
  'page_view',
  'ide_run',
  'visualizer_trace',
  'lesson_completed',
  'project_shared',
  'project_forked',
  'referral_clicked',
  'room_created',
]);

function sanitizeProperties(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (lower.includes('key') || lower.includes('token') || lower.includes('secret') || lower.includes('password') || lower.includes('email')) {
      continue;
    }
    if (typeof value === 'string') {
      clean[key.slice(0, 32)] = value.slice(0, 120);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      clean[key.slice(0, 32)] = value;
    }
  }
  return clean;
}

export function registerCommunityRoutes(app: Hono<{ Bindings: CompetitiveEnv }>) {
  app.post('/api/analytics', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ recorded: false, reason: 'Analytics database is not configured.' }, 503);
    }

    const body = (await c.req.json().catch(() => null)) as {
      sessionHash?: string;
      eventName?: string;
      route?: string;
      properties?: unknown;
    } | null;

    if (!body?.eventName || !ALLOWED_ANALYTICS_EVENTS.has(body.eventName)) {
      return c.json({ error: 'Unsupported or missing analytics eventName.' }, 400);
    }
    const route = typeof body.route === 'string' && body.route.startsWith('/') ? body.route.slice(0, 120) : '/';
    const sessionHash =
      typeof body.sessionHash === 'string' && body.sessionHash.length >= 8
        ? body.sessionHash.slice(0, 64)
        : 'anonymous';

    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let userId: string | null = null;
    const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (token) {
      const { data } = await admin.auth.getUser(token);
      userId = data.user?.id ?? null;
    }

    const { error } = await admin.from('analytics_events').insert({
      session_hash: sessionHash,
      user_id: userId,
      event_name: body.eventName,
      route,
      properties: sanitizeProperties(body.properties),
    });

    if (error) {
      return c.json({ recorded: false, error: error.message }, 500);
    }
    return c.json({ recorded: true });
  });

  app.get('/api/analytics/summary', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ configured: false, totals: {} }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return c.json({ error: 'Authentication required.' }, 401);
    const { data: userRes } = await admin.auth.getUser(token);
    if (!userRes.user) return c.json({ error: 'Invalid session.' }, 401);

    const { data: rows } = await admin
      .from('analytics_events')
      .select('event_name, route')
      .order('created_at', { ascending: false })
      .limit(500);

    const byEvent: Record<string, number> = {};
    for (const r of rows ?? []) {
      const name = String(r.event_name);
      byEvent[name] = (byEvent[name] ?? 0) + 1;
    }
    return c.json({ configured: true, sampledEvents: (rows ?? []).length, byEvent });
  });

  app.post('/api/referrals/claim', async (c) => {
    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ error: 'Referrals require Supabase configuration.' }, 503);
    }
    const admin = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return c.json({ error: 'Authentication required.' }, 401);
    const { data: userRes } = await admin.auth.getUser(token);
    if (!userRes.user) return c.json({ error: 'Invalid session.' }, 401);

    const body = (await c.req.json().catch(() => null)) as { code?: string } | null;
    const rawCode = (body?.code ?? '').trim();
    if (!rawCode || rawCode.length < 3) {
      return c.json({ error: 'Referral username or code is required.' }, 400);
    }

    const { data: referrer } = await admin
      .from('profiles')
      .select('id, username')
      .ilike('username', rawCode)
      .maybeSingle();

    if (!referrer) {
      return c.json({ error: 'Referrer handle not found.' }, 404);
    }
    if (String(referrer.id) === userRes.user.id) {
      return c.json({ error: 'Self-referrals are not permitted.' }, 400);
    }

    const { error } = await admin.from('referrals').insert({
      referrer_id: referrer.id,
      referred_user_id: userRes.user.id,
      code: String(referrer.username),
      status: 'qualified',
    });

    if (error) {
      return c.json({ error: error.message }, 409);
    }
    return c.json({ claimed: true, referrerUsername: referrer.username });
  });
}
