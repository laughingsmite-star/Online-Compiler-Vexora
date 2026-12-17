import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createClient } from '@supabase/supabase-js';
import {
  calculateLevelFromXp,
  computeStreakUpdate,
  getLocalDateInTimezone,
  validateAiRequest,
  validateExecutionRequest,
  type AiProviderId,
  type AiRequest,
  type AiResponse,
  type ContributionCategory,
  type ExecutionRequest,
  type ExecutionResult,
  type SandboxHealthStatus,
  type StreakState,
} from '@vexora/shared';
import { invokeAiProvider } from './aiProvider.js';
import { registerCompetitiveRoutes, type CompetitiveEnv } from './competitive.js';
import { registerCommunityRoutes } from './community.js';

export interface Env extends CompetitiveEnv {
  ALLOWED_ORIGIN?: string;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
}

const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  return true;
}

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

export function createApiApp() {
  const app = new Hono<{ Bindings: Env }>();

  app.use('/api/*', async (c, next) => {
    const origin = c.env?.ALLOWED_ORIGIN || '*';
    const mw = cors({
      origin,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'x-ai-api-key'],
    });
    await mw(c, next);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Cache-Control', 'no-store');
  });

  app.get('/api/health', async (c) => {
    const sandboxUrl = c.env?.SANDBOX_URL?.replace(/\/$/, '');
    if (!sandboxUrl) {
      const status: SandboxHealthStatus = {
        online: false,
        languages: [],
        mode: 'unconfigured',
        message: 'Native sandbox URL is not configured; browser WASM runtimes remain available.',
        checkedAt: Date.now(),
      };
      return c.json({ ok: true, api: 'vexora-worker', sandbox: status });
    }

    try {
      const res = await fetch(`${sandboxUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) {
        throw new Error(`Sandbox health HTTP ${res.status}`);
      }
      const sandbox = (await res.json()) as SandboxHealthStatus;
      return c.json({ ok: true, api: 'vexora-worker', sandbox });
    } catch (err) {
      const status: SandboxHealthStatus = {
        online: false,
        languages: [],
        mode: 'remote',
        message: err instanceof Error ? err.message : 'Sandbox unreachable',
        checkedAt: Date.now(),
      };
      return c.json({ ok: true, api: 'vexora-worker', sandbox: status });
    }
  });

  app.post('/api/execute', async (c) => {
    const clientIp = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
    if (!checkRateLimit(clientIp)) {
      return c.json({ error: 'Rate limit exceeded. Please wait before submitting again.' }, 429);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const validation = validateExecutionRequest(body);
    if (!validation.valid) {
      return c.json({ error: 'Invalid execution payload', details: validation.errors }, 400);
    }

    const req = body as ExecutionRequest;
    if (req.language !== 'c' && req.language !== 'cpp' && req.language !== 'java') {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: `Language "${req.language}" is not routed to the native sandbox.`,
      };
      return c.json(unavailable, 400);
    }

    const sandboxUrl = c.env?.SANDBOX_URL?.replace(/\/$/, '');
    if (!sandboxUrl) {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Native execution sandbox is not configured on this API deployment.',
      };
      return c.json(unavailable, 503);
    }

    const rawBody = JSON.stringify(req);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (c.env?.SANDBOX_HMAC_SECRET) {
      headers['x-vexora-signature'] = await signPayload(c.env.SANDBOX_HMAC_SECRET, rawBody);
    }

    try {
      const res = await fetch(`${sandboxUrl}/execute`, {
        method: 'POST',
        headers,
        body: rawBody,
        signal: AbortSignal.timeout(15_000),
      });
      const result = (await res.json()) as ExecutionResult;
      return c.json(result, res.ok ? 200 : 502);
    } catch (err) {
      const unavailable: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'unavailable',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Native sandbox unreachable',
        exitCode: null,
        durationMs: 0,
        truncatedOutput: false,
        unavailableReason: 'Native execution sandbox could not be reached.',
      };
      return c.json(unavailable, 503);
    }
  });

  app.get('/api/ai/status', (c) => {
    const serverProviders: AiProviderId[] = [];
    if (c.env?.GEMINI_API_KEY) serverProviders.push('gemini');
    if (c.env?.OPENROUTER_API_KEY) serverProviders.push('openrouter');
    return c.json({
      serverConfigured: serverProviders.length > 0,
      serverProviders,
      supportsByok: true,
    });
  });

  app.post('/api/ai', async (c) => {
    const clientIp = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
    if (!checkRateLimit(clientIp)) {
      return c.json({ error: 'Rate limit exceeded. Please wait before asking again.' }, 429);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const validation = validateAiRequest(body);
    if (!validation.valid) {
      return c.json({ error: 'Invalid AI request', details: validation.errors }, 400);
    }

    const aiReq = body as AiRequest;
    const provider: AiProviderId = aiReq.provider ?? 'gemini';
    const byokKey = c.req.header('x-ai-api-key')?.trim();

    let resolvedKey = byokKey;
    if (!resolvedKey) {
      if (provider === 'gemini' && c.env?.GEMINI_API_KEY) resolvedKey = c.env.GEMINI_API_KEY;
      else if (provider === 'openrouter' && c.env?.OPENROUTER_API_KEY) {
        resolvedKey = c.env.OPENROUTER_API_KEY;
      }
    }

    if (!resolvedKey) {
      const unconfigured: AiResponse = {
        available: false,
        provider,
        text: '',
        unavailableReason:
          'No AI provider key configured on server or supplied via BYOK. Add your own free API key to use the assistant.',
        durationMs: 0,
      };
      return c.json(unconfigured, 503);
    }

    const result = await invokeAiProvider({
      request: aiReq,
      provider,
      apiKey: resolvedKey,
    });

    return c.json(result, result.available ? 200 : 502);
  });

  app.post('/api/contributions', async (c) => {
    const supabaseUrl = c.env?.SUPABASE_URL;
    const serviceKey = c.env?.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return c.json(
        { recorded: false, reason: 'Supabase backend is not configured on this API deployment.' },
        503
      );
    }

    const authHeader = c.req.header('authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return c.json({ error: 'Authentication required.' }, 401);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !userData.user) {
      return c.json({ error: 'Invalid or expired session token.' }, 401);
    }

    const body = (await c.req.json().catch(() => null)) as {
      category?: ContributionCategory;
      sourceRef?: string;
    } | null;

    const allowedCategories = new Set<ContributionCategory>([
      'submission',
      'lesson',
      'challenge',
      'project_update',
      'visualization',
      'match',
    ]);

    if (!body?.category || !allowedCategories.has(body.category) || !body.sourceRef?.trim()) {
      return c.json({ error: 'Valid category and sourceRef are required.' }, 400);
    }

    const userId = userData.user.id;
    const { data: prefs } = await admin
      .from('user_preferences')
      .select('timezone')
      .eq('user_id', userId)
      .maybeSingle();

    const timezone = (prefs?.timezone as string | undefined) || 'UTC';
    const activityDate = getLocalDateInTimezone(Date.now(), timezone);
    const points = body.category === 'submission' || body.category === 'match' ? 3 : 1;

    const { error: insertErr } = await admin.from('contributions').insert({
      user_id: userId,
      activity_date: activityDate,
      category: body.category,
      source_ref: body.sourceRef.trim().slice(0, 120),
      points,
    });

    if (insertErr) {
      // Unique constraint (user_id, category, source_ref) prevents duplicate contribution farming
      return c.json({ recorded: false, duplicate: true, activityDate }, 200);
    }

    const { data: streakRow } = await admin
      .from('streaks')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    const prevStreak: StreakState = {
      currentStreak: (streakRow?.current_streak as number | undefined) ?? 0,
      longestStreak: (streakRow?.longest_streak as number | undefined) ?? 0,
      lastActiveDate: (streakRow?.last_active_date as string | null | undefined) ?? null,
      timezone,
      freezeTokens: (streakRow?.freeze_tokens as number | undefined) ?? 1,
    };

    const nextStreak = computeStreakUpdate(prevStreak, activityDate);
    await admin.from('streaks').upsert({
      user_id: userId,
      current_streak: nextStreak.currentStreak,
      longest_streak: nextStreak.longestStreak,
      last_active_date: nextStreak.lastActiveDate,
      timezone,
      freeze_tokens: nextStreak.freezeTokens,
      updated_at: new Date().toISOString(),
    });

    const { data: prof } = await admin
      .from('profiles')
      .select('xp')
      .eq('id', userId)
      .maybeSingle();
    const nextXp = ((prof?.xp as number | undefined) ?? 0) + points * 10;
    const { level } = calculateLevelFromXp(nextXp);
    await admin.from('profiles').update({ xp: nextXp, level }).eq('id', userId);

    return c.json({ recorded: true, activityDate, streak: nextStreak, xp: nextXp, level });
  });

  registerCompetitiveRoutes(app);
  registerCommunityRoutes(app);

  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.notFound();
  });

  return app;
}

const app = createApiApp();
export default app;
