import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AI_PROVIDER_GUIDES,
  type AiAction,
  type AiProviderId,
  type AiResponse,
  type ExecutionTrace,
} from '@vexora/shared';
import { requestAiAssistance, summarizeTraceForAi, testAiConnection } from '@/lib/ai/aiClient';
import {
  clearByokConfig,
  loadByokConfig,
  maskApiKey,
  saveByokConfig,
  type ByokConfig,
  type KeyStorageMode,
} from '@/lib/ai/byokStore';
import { Badge, Button, Panel } from '@/components/ui/Primitives';

const QUICK_ACTIONS: Array<{ action: AiAction; label: string }> = [
  { action: 'explain_program', label: 'Explain Program' },
  { action: 'explain_selection', label: 'Explain Selection' },
  { action: 'explain_trace', label: 'Explain Trace' },
  { action: 'debug_error', label: 'Debug Error' },
  { action: 'suggest_improvements', label: 'Improve Code' },
  { action: 'generate_comments', label: 'Add Comments' },
  { action: 'generate_tests', label: 'Generate Tests' },
  { action: 'explain_complexity', label: 'Complexity' },
];

export function AiAssistantPanel({
  language,
  fileName,
  code,
  selectedCode,
  errorOutput,
  trace,
}: {
  language: string;
  fileName: string;
  code: string;
  selectedCode: string;
  errorOutput?: string;
  trace: ExecutionTrace | null;
}) {
  const [byok, setByok] = useState<ByokConfig | null>(() => loadByokConfig());
  const [wizardOpen, setWizardOpen] = useState(() => !loadByokConfig());

  // Wizard fields
  const [provider, setProvider] = useState<AiProviderId>(byok?.provider ?? 'gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelInput, setModelInput] = useState(
    byok?.model ?? AI_PROVIDER_GUIDES.gemini.defaultModel
  );
  const [storageMode, setStorageMode] = useState<KeyStorageMode>(byok?.storageMode ?? 'session');
  const [testStatus, setTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingKey, setTestingKey] = useState(false);

  // Assistant chat state
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AiResponse | null>(null);

  const guide = AI_PROVIDER_GUIDES[provider];

  async function handleSaveAndTest(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setTestStatus({ ok: false, message: 'Paste an API key first.' });
      return;
    }

    const candidate: ByokConfig = {
      provider,
      apiKey: trimmed,
      model: modelInput.trim() || guide.defaultModel,
      storageMode,
    };

    setTestingKey(true);
    setTestStatus(null);
    const ping = await testAiConnection(candidate);
    setTestingKey(false);

    if (ping.available) {
      saveByokConfig(candidate);
      setByok(candidate);
      setApiKeyInput('');
      setWizardOpen(false);
      setTestStatus({
        ok: true,
        message: `Connected to ${guide.name} (${candidate.model}) in ${ping.durationMs} ms.`,
      });
    } else {
      setTestStatus({
        ok: false,
        message: ping.unavailableReason || 'Connection test failed.',
      });
    }
  }

  function handleSaveWithoutTest() {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setTestStatus({ ok: false, message: 'Paste an API key first.' });
      return;
    }
    const candidate: ByokConfig = {
      provider,
      apiKey: trimmed,
      model: modelInput.trim() || guide.defaultModel,
      storageMode,
    };
    saveByokConfig(candidate);
    setByok(candidate);
    setApiKeyInput('');
    setWizardOpen(false);
    setTestStatus({ ok: true, message: `Saved ${guide.name} key locally.` });
  }

  async function runAction(action: AiAction, customQuestion?: string) {
    setLoading(true);
    const res = await requestAiAssistance(
      {
        action,
        provider: byok?.provider,
        model: byok?.model,
        language,
        fileName,
        code,
        selectedCode: selectedCode || undefined,
        errorOutput: errorOutput || undefined,
        traceSummary: summarizeTraceForAi(trace),
        question: customQuestion,
      },
      byok
    );
    setResponse(res);
    setLoading(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Bot className="w-4 h-4 text-[var(--vx-cyan)]" aria-hidden="true" />
          <span className="font-semibold text-xs text-[var(--vx-text)]">AI Assistant</span>
        </div>
        <div className="flex items-center gap-1">
          {byok ? (
            <Badge tone="green">
              {AI_PROVIDER_GUIDES[byok.provider].id} • {maskApiKey(byok.apiKey)}
            </Badge>
          ) : (
            <Badge tone="amber">Key Required</Badge>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setWizardOpen((v) => !v)}
            aria-expanded={wizardOpen}
            title="Configure BYOK API Key"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Guided BYOK Key Setup Wizard */}
      {wizardOpen && (
        <Panel className="p-3 space-y-3 bg-[var(--vx-bg)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--vx-text)]">
              Guided API Key Setup (BYOK)
            </span>
            {byok && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  clearByokConfig();
                  setByok(null);
                  setTestStatus(null);
                }}
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>Clear Key</span>
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] text-[var(--vx-text-muted)]">
              Provider
              <select
                aria-label="AI provider"
                value={provider}
                onChange={(e) => {
                  const next = e.target.value as AiProviderId;
                  setProvider(next);
                  setModelInput(AI_PROVIDER_GUIDES[next].defaultModel);
                  setTestStatus(null);
                }}
                className="mt-1 w-full bg-[var(--vx-surface-2)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] px-2 py-1.5 text-xs text-[var(--vx-text)]"
              >
                {Object.values(AI_PROVIDER_GUIDES).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="p-2.5 rounded bg-[var(--vx-surface-2)] border border-[var(--vx-border)] space-y-1.5 text-[11px] text-[var(--vx-text-muted)]">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[var(--vx-text)]">How to get your key:</strong>
                <a
                  href={guide.keyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--vx-cyan)] hover:underline no-underline"
                >
                  <span>Open Key Portal</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <ol className="m-0 pl-4 space-y-1">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="text-[10px] text-[var(--vx-text-subtle)] pt-0.5">
                {guide.rateLimitNote}
              </div>
            </div>

            <form onSubmit={handleSaveAndTest} className="space-y-2">
              <label className="block text-[11px] text-[var(--vx-text-muted)]">
                API Key ({guide.keyPrefixHint})
                <input
                  type="password"
                  autoComplete="off"
                  placeholder={`Paste ${guide.id} key...`}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  className="mt-1 w-full bg-[var(--vx-surface-2)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] px-2.5 py-1.5 text-xs font-mono text-[var(--vx-text)]"
                />
              </label>

              <label className="block text-[11px] text-[var(--vx-text-muted)]">
                Model ID
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  className="mt-1 w-full bg-[var(--vx-surface-2)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] px-2.5 py-1.5 text-xs font-mono text-[var(--vx-text)]"
                />
              </label>

              <label className="block text-[11px] text-[var(--vx-text-muted)]">
                Browser Key Storage
                <select
                  aria-label="API key storage mode"
                  value={storageMode}
                  onChange={(e) => setStorageMode(e.target.value as KeyStorageMode)}
                  className="mt-1 w-full bg-[var(--vx-surface-2)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] px-2 py-1.5 text-xs text-[var(--vx-text)]"
                >
                  <option value="session">This tab session only (Recommended)</option>
                  <option value="local">Remember on this device (localStorage)</option>
                </select>
              </label>

              <div className="flex items-start gap-1.5 text-[10px] text-[var(--vx-text-subtle)]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[var(--vx-amber)] mt-0.5" aria-hidden="true" />
                <span>
                  Keys stay strictly in your browser and are never logged or stored in VEXORA&apos;s
                  database. Do not save keys on shared computers.
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button type="submit" size="sm" variant="primary" disabled={testingKey}>
                  {testingKey ? 'Testing...' : 'Test & Save Key'}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={handleSaveWithoutTest}>
                  Save Only
                </Button>
              </div>
            </form>

            {testStatus && (
              <div
                className={`p-2 rounded text-[11px] flex items-start gap-1.5 ${
                  testStatus.ok
                    ? 'bg-emerald-500/12 text-[var(--vx-green)]'
                    : 'bg-red-500/12 text-[var(--vx-red)]'
                }`}
              >
                {testStatus.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />}
                <span>{testStatus.message}</span>
              </div>
            )}
          </div>
        </Panel>
      )}

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_ACTIONS.map(({ action, label }) => {
          const disabled =
            loading ||
            (action === 'explain_selection' && !selectedCode.trim()) ||
            (action === 'explain_trace' && !trace) ||
            (action === 'debug_error' && !errorOutput?.trim());
          return (
            <Button
              key={action}
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => void runAction(action)}
            >
              <Sparkles className="w-3 h-3 text-[var(--vx-violet)]" aria-hidden="true" />
              <span>{label}</span>
            </Button>
          );
        })}
      </div>

      {/* Custom Question Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!question.trim() || loading) return;
          void runAction('ask', question.trim());
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          aria-label="Ask AI about your code"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about this code or trace..."
          className="flex-1 min-w-0 bg-[var(--vx-bg)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] px-2.5 py-1.5 text-xs text-[var(--vx-text)]"
        />
        <Button type="submit" size="sm" variant="primary" disabled={loading || !question.trim()}>
          <Send className="w-3 h-3" aria-hidden="true" />
        </Button>
      </form>

      {/* AI Response or Honest Unconfigured State */}
      {loading && (
        <p className="text-xs text-[var(--vx-cyan)] m-0">Requesting response from provider...</p>
      )}

      {response && !loading && (
        <Panel className="p-3 space-y-2 bg-[var(--vx-bg)]">
          {response.available ? (
            <>
              <div className="flex items-center justify-between text-[10px] text-[var(--vx-text-subtle)]">
                <span>
                  {response.provider} • {response.model}
                </span>
                <span>{response.durationMs} ms</span>
              </div>
              <pre className="m-0 whitespace-pre-wrap font-sans text-xs text-[var(--vx-text)] leading-relaxed">
                {response.text}
              </pre>
            </>
          ) : (
            <div role="alert" className="text-xs text-[var(--vx-red)] space-y-1">
              <div className="font-semibold">AI Provider Unavailable</div>
              <div>{response.unavailableReason}</div>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
