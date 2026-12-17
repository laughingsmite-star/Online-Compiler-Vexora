import {
  AI_PROVIDER_GUIDES,
  buildAiPrompt,
  type AiProviderId,
  type AiRequest,
  type AiResponse,
} from '@vexora/shared';

interface GeminiInteractionStep {
  type?: string;
  content?: Array<{ type?: string; text?: string }>;
}

interface GeminiInteractionPayload {
  output_text?: string;
  steps?: GeminiInteractionStep[];
  error?: { message?: string };
}

export function extractGeminiText(payload: GeminiInteractionPayload): string {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }
  if (Array.isArray(payload.steps)) {
    const chunks: string[] = [];
    for (const step of payload.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item.type === 'text' && typeof item.text === 'string') {
            chunks.push(item.text);
          }
        }
      }
    }
    if (chunks.length > 0) return chunks.join('');
  }
  return '';
}

export async function invokeAiProvider(opts: {
  request: AiRequest;
  provider: AiProviderId;
  apiKey: string;
  fetchImpl?: typeof fetch;
}): Promise<AiResponse> {
  const { request, provider, apiKey, fetchImpl = fetch } = opts;
  const start = performance.now();
  const guide = AI_PROVIDER_GUIDES[provider];
  const model = request.model?.trim() || guide.defaultModel;
  const { system, user } = buildAiPrompt(request);

  try {
    if (provider === 'gemini') {
      const res = await fetchImpl('https://generativelanguage.googleapis.com/v1/interactions', {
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
      const json = (await res.json()) as GeminiInteractionPayload;
      if (!res.ok) {
        return {
          available: false,
          provider,
          model,
          text: '',
          unavailableReason: json.error?.message || `Gemini API returned HTTP ${res.status}`,
          durationMs: Math.round(performance.now() - start),
        };
      }
      const text = extractGeminiText(json);
      return {
        available: true,
        provider,
        model,
        text: text || 'Empty response from Gemini.',
        durationMs: Math.round(performance.now() - start),
      };
    }

    if (provider === 'openai' || provider === 'openrouter') {
      const endpoint =
        provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const res = await fetchImpl(endpoint, {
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
          provider,
          model,
          text: '',
          unavailableReason: json.error?.message || `${guide.name} returned HTTP ${res.status}`,
          durationMs: Math.round(performance.now() - start),
        };
      }
      return {
        available: true,
        provider,
        model,
        text: json.choices?.[0]?.message?.content || 'Empty response from provider.',
        durationMs: Math.round(performance.now() - start),
      };
    }

    // Anthropic Messages API
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system,
        messages: [{ role: 'user', content: user }],
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const json = (await res.json()) as {
      content?: Array<{ text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        available: false,
        provider,
        model,
        text: '',
        unavailableReason: json.error?.message || `Anthropic API returned HTTP ${res.status}`,
        durationMs: Math.round(performance.now() - start),
      };
    }
    return {
      available: true,
      provider,
      model,
      text: json.content?.[0]?.text || 'Empty response from Anthropic.',
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      available: false,
      provider,
      model,
      text: '',
      unavailableReason: err instanceof Error ? err.message : 'AI provider request failed.',
      durationMs: Math.round(performance.now() - start),
    };
  }
}
