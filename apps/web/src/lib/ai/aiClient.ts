import {
  AI_PROVIDER_GUIDES,
  buildAiPrompt,
  type AiProviderId,
  type AiRequest,
  type AiResponse,
  type ExecutionTrace,
} from '@vexora/shared';
import { HAS_CONFIGURED_API } from '@/lib/execution/executionManager';
import type { ByokConfig } from './byokStore';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function summarizeTraceForAi(trace: ExecutionTrace | null): string | undefined {
  if (!trace) return undefined;
  const sample = trace.events
    .slice(0, 40)
    .map((ev) => {
      if (ev.type === 'function_enter') return `L${ev.line} enter ${ev.data.frameName}`;
      if (ev.type === 'var_create' || ev.type === 'var_update' || ev.type === 'array_update') {
        return `L${ev.line} ${ev.data.varName} = ${ev.data.value?.display ?? ''}`;
      }
      if (ev.type === 'return') return `L${ev.line} return ${ev.data.returnValue?.display ?? ''}`;
      if (ev.type === 'exception') return `L${ev.line} exception ${ev.data.message ?? ''}`;
      return `L${ev.line} ${ev.type}`;
    })
    .join('\n');
  return `Runtime: ${trace.metadata.runtimeName}, Total events: ${trace.metadata.totalEvents}\n${sample}`;
}

async function callGeminiDirect(req: AiRequest, apiKey: string, model: string): Promise<AiResponse> {
  const start = performance.now();
  const { system, user } = buildAiPrompt(req);
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model,
        input: user,
        system_instruction: system,
        store: false,
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const json = (await res.json()) as {
      output_text?: string;
      steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        available: false,
        provider: 'gemini',
        model,
        text: '',
        unavailableReason: json.error?.message || `Gemini API returned HTTP ${res.status}`,
        durationMs: Math.round(performance.now() - start),
      };
    }

    let text = json.output_text ?? '';
    if (!text && Array.isArray(json.steps)) {
      text = json.steps
        .filter((s) => s.type === 'model_output')
        .flatMap((s) => s.content ?? [])
        .filter((c) => c.type === 'text' && c.text)
        .map((c) => c.text)
        .join('');
    }
    return {
      available: true,
      provider: 'gemini',
      model,
      text: text || 'Empty response from Gemini.',
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      available: false,
      provider: 'gemini',
      model,
      text: '',
      unavailableReason: err instanceof Error ? err.message : 'Failed to reach Gemini API.',
      durationMs: Math.round(performance.now() - start),
    };
  }
}

async function callOpenRouterDirect(
  req: AiRequest,
  apiKey: string,
  model: string
): Promise<AiResponse> {
  const start = performance.now();
  const { system, user } = buildAiPrompt(req);
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        available: false,
        provider: 'openrouter',
        model,
        text: '',
        unavailableReason: json.error?.message || `OpenRouter API returned HTTP ${res.status}`,
        durationMs: Math.round(performance.now() - start),
      };
    }
    return {
      available: true,
      provider: 'openrouter',
      model,
      text: json.choices?.[0]?.message?.content || 'Empty response from OpenRouter.',
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      available: false,
      provider: 'openrouter',
      model,
      text: '',
      unavailableReason: err instanceof Error ? err.message : 'Failed to reach OpenRouter API.',
      durationMs: Math.round(performance.now() - start),
    };
  }
}

export async function requestAiAssistance(
  req: AiRequest,
  byok: ByokConfig | null
): Promise<AiResponse> {
  const provider: AiProviderId = byok?.provider ?? req.provider ?? 'gemini';
  const model = byok?.model || req.model || AI_PROVIDER_GUIDES[provider].defaultModel;

  // Prefer Worker proxy when API is configured so keys/headers stay uniform across all providers
  if (HAS_CONFIGURED_API) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (byok?.apiKey) {
        headers['x-ai-api-key'] = byok.apiKey;
      }
      const res = await fetch(`${API_BASE}/api/ai`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...req, provider, model }),
        signal: AbortSignal.timeout(25_000),
      });
      return (await res.json()) as AiResponse;
    } catch (err) {
      return {
        available: false,
        provider,
        model,
        text: '',
        unavailableReason: err instanceof Error ? err.message : 'AI proxy request failed.',
        durationMs: 0,
      };
    }
  }

  // Pure static frontend mode with user BYOK
  if (!byok?.apiKey) {
    return {
      available: false,
      provider,
      text: '',
      unavailableReason:
        'No AI provider is configured. Add your own free Gemini or OpenRouter API key below.',
      durationMs: 0,
    };
  }

  if (provider === 'gemini') {
    return callGeminiDirect({ ...req, provider, model }, byok.apiKey, model);
  }
  if (provider === 'openrouter') {
    return callOpenRouterDirect({ ...req, provider, model }, byok.apiKey, model);
  }

  return {
    available: false,
    provider,
    model,
    text: '',
    unavailableReason: `${AI_PROVIDER_GUIDES[provider].name} requires the VEXORA Worker API proxy (VITE_API_URL) due to browser CORS restrictions. Use Google Gemini or OpenRouter directly, or configure VITE_API_URL.`,
    durationMs: 0,
  };
}

export async function testAiConnection(byok: ByokConfig): Promise<AiResponse> {
  return requestAiAssistance(
    {
      action: 'ask',
      provider: byok.provider,
      model: byok.model,
      language: 'text',
      fileName: 'ping.txt',
      code: '',
      question: 'Reply with only the word OK.',
    },
    byok
  );
}
