import type { AiProviderId } from './aiClient';

export type PersonalAiProvider = Exclude<AiProviderId, 'auto'>;

const STORAGE_KEY = 'codelab_personal_ai_keys_v1';

type StoredKeys = Partial<Record<PersonalAiProvider, string>>;

function readKeys(): StoredKeys {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const value = parsed as Record<string, unknown>;
    return {
      gemini: typeof value.gemini === 'string' ? value.gemini : undefined,
      deepseek: typeof value.deepseek === 'string' ? value.deepseek : undefined,
      openai: typeof value.openai === 'string' ? value.openai : undefined,
    };
  } catch {
    return {};
  }
}

export function resolvePersonalAiProvider(provider: AiProviderId): AiProviderId {
  if (provider !== 'auto') return provider;
  const keys = readKeys();
  if (keys.gemini?.trim()) return 'gemini';
  if (keys.deepseek?.trim()) return 'deepseek';
  if (keys.openai?.trim()) return 'openai';
  return 'auto';
}

export function getPersonalAiKey(provider: AiProviderId): string | undefined {
  if (provider === 'auto') return undefined;
  const key = readKeys()[provider]?.trim();
  return key || undefined;
}

export function savePersonalAiKey(provider: PersonalAiProvider, key: string): void {
  if (typeof window === 'undefined') return;
  const keys = readKeys();
  const value = key.trim();
  if (value) keys[provider] = value;
  else delete keys[provider];
  if (Object.values(keys).every((item) => !item)) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }
}

export function hasPersonalAiKey(provider: PersonalAiProvider): boolean {
  return Boolean(getPersonalAiKey(provider));
}

export function clearPersonalAiKeys(): void {
  if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY);
}
