export type AiProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter';

export type AiAction =
  | 'explain_selection'
  | 'explain_program'
  | 'explain_trace'
  | 'debug_error'
  | 'suggest_improvements'
  | 'generate_comments'
  | 'generate_tests'
  | 'explain_algorithm'
  | 'explain_complexity'
  | 'ask';

export interface AiProviderGuide {
  id: AiProviderId;
  name: string;
  defaultModel: string;
  hasFreeTier: boolean;
  supportsDirectBrowser: boolean;
  keyUrl: string;
  keyPrefixHint: string;
  steps: string[];
  rateLimitNote: string;
}

export const AI_PROVIDER_GUIDES: Record<AiProviderId, AiProviderGuide> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini (Free Tier)',
    defaultModel: 'gemini-4-hydrogen',
    hasFreeTier: true,
    supportsDirectBrowser: true,
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPrefixHint: 'AIza...',
    steps: [
      'Open Google AI Studio (aistudio.google.com/apikey) and sign in with your Google account.',
      'Click "Create API key" (free tier available without a credit card in supported regions).',
      'Copy the generated key and paste it below. Choose "This tab only" or "Remember on this device".',
      'Click "Test & Save Key" to verify connectivity before using the AI Assistant.',
    ],
    rateLimitNote: 'Subject to Google AI Studio free-tier RPM/RPD quotas; never unlimited.',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter (Free & Paid Models)',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    hasFreeTier: true,
    supportsDirectBrowser: true,
    keyUrl: 'https://openrouter.ai/keys',
    keyPrefixHint: 'sk-or-...',
    steps: [
      'Create a free account at openrouter.ai and open the Keys page.',
      'Generate a new API key and paste it below.',
      'Select a ":free" model or your preferred model.',
    ],
    rateLimitNote: 'Free models enforce strict per-minute and daily request caps.',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    hasFreeTier: false,
    supportsDirectBrowser: false,
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPrefixHint: 'sk-...',
    steps: [
      'Sign in at platform.openai.com/api-keys and create a secret key.',
      'Requires an active API balance/credits on your OpenAI account.',
      'Requests route through the VEXORA Worker /api/ai proxy (never stored on server).',
    ],
    rateLimitNote: 'Usage bills against your own OpenAI account.',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-3-5-haiku-latest',
    hasFreeTier: false,
    supportsDirectBrowser: false,
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyPrefixHint: 'sk-ant-...',
    steps: [
      'Sign in at console.anthropic.com and create an API key.',
      'Requires Anthropic API credits on your account.',
      'Requests route through the VEXORA Worker /api/ai proxy (never stored on server).',
    ],
    rateLimitNote: 'Usage bills against your own Anthropic account.',
  },
};

export interface AiRequest {
  action: AiAction;
  provider?: AiProviderId;
  model?: string;
  language: string;
  fileName: string;
  code: string;
  selectedCode?: string;
  errorOutput?: string;
  traceSummary?: string;
  question?: string;
}

export interface AiResponse {
  available: boolean;
  provider?: AiProviderId;
  model?: string;
  text: string;
  unavailableReason?: string;
  durationMs: number;
}

export function validateAiRequest(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['AI request must be an object.'] };
  }
  const r = input as Partial<AiRequest>;
  if (!r.action || typeof r.action !== 'string') errors.push('Missing action.');
  if (!r.language || typeof r.language !== 'string') errors.push('Missing language.');
  if (typeof r.code !== 'string') errors.push('Missing code.');
  else if (r.code.length > 64 * 1024) errors.push('Code exceeds 64 KB AI context limit.');
  if (r.question && r.question.length > 4000) errors.push('Question exceeds 4000 characters.');
  return { valid: errors.length === 0, errors };
}

export function buildAiPrompt(req: AiRequest): { system: string; user: string } {
  const system =
    'You are VEXORA AI, a concise, accurate programming and algorithm tutor. Explain clearly with concrete steps, mention exact line behavior when relevant, and never invent execution outputs you were not given.';

  const parts: string[] = [
    `Action: ${req.action}`,
    `Language: ${req.language}`,
    `File: ${req.fileName || 'untitled'}`,
  ];
  if (req.selectedCode?.trim()) {
    parts.push(`Selected Code:\n\`\`\`${req.language}\n${req.selectedCode}\n\`\`\``);
  }
  if (req.code.trim()) {
    parts.push(`Full Program:\n\`\`\`${req.language}\n${req.code.slice(0, 16000)}\n\`\`\``);
  }
  if (req.errorOutput?.trim()) {
    parts.push(`Error / Stderr:\n${req.errorOutput.slice(0, 4000)}`);
  }
  if (req.traceSummary?.trim()) {
    parts.push(`Execution Trace Summary:\n${req.traceSummary.slice(0, 6000)}`);
  }
  if (req.question?.trim()) {
    parts.push(`User Question: ${req.question}`);
  }

  return { system, user: parts.join('\n\n') };
}
