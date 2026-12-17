import { AI_PROVIDER_GUIDES, type AiProviderId } from '@vexora/shared';

export type KeyStorageMode = 'session' | 'local';

export interface ByokConfig {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  storageMode: KeyStorageMode;
}

const STORAGE_KEY = 'vexora.ai.byok.v1';

export function loadByokConfig(): ByokConfig | null {
  if (typeof window === 'undefined') return null;

  for (const [mode, store] of [
    ['session', window.sessionStorage],
    ['local', window.localStorage],
  ] as const) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<ByokConfig>;
      if (parsed.apiKey && parsed.provider && parsed.provider in AI_PROVIDER_GUIDES) {
        return {
          provider: parsed.provider,
          apiKey: parsed.apiKey,
          model: parsed.model || AI_PROVIDER_GUIDES[parsed.provider].defaultModel,
          storageMode: mode,
        };
      }
    } catch {
      // Ignore malformed storage entry
    }
  }
  return null;
}

export function saveByokConfig(config: ByokConfig): void {
  if (typeof window === 'undefined') return;
  clearByokConfig();

  const payload = JSON.stringify({
    provider: config.provider,
    apiKey: config.apiKey.trim(),
    model: config.model.trim() || AI_PROVIDER_GUIDES[config.provider].defaultModel,
    storageMode: config.storageMode,
  });

  const targetStore = config.storageMode === 'local' ? window.localStorage : window.sessionStorage;
  targetStore.setItem(STORAGE_KEY, payload);
}

export function clearByokConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
