import { HAS_CONFIGURED_API } from '@/lib/execution/executionManager';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function getSessionHash(): string {
  if (typeof window === 'undefined') return 'server-ssr';
  const key = 'vexora.analytics.session';
  let existing = window.sessionStorage.getItem(key);
  if (!existing) {
    const arr = new Uint8Array(12);
    window.crypto.getRandomValues(arr);
    existing = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    window.sessionStorage.setItem(key, existing);
  }
  return existing;
}

export async function trackAnalyticsEvent(
  eventName:
    | 'page_view'
    | 'ide_run'
    | 'visualizer_trace'
    | 'lesson_completed'
    | 'project_shared'
    | 'project_forked'
    | 'referral_clicked'
    | 'room_created',
  route: string,
  properties: Record<string, string | number | boolean> = {},
  accessToken?: string
): Promise<void> {
  if (!HAS_CONFIGURED_API) return;
  try {
    await fetch(`${API_BASE}/api/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({
        sessionHash: getSessionHash(),
        eventName,
        route,
        properties,
      }),
      keepalive: true,
    });
  } catch {
    // Non-blocking analytics failure
  }
}
