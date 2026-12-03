import type { SupportedStorage } from '@supabase/supabase-js';

export const STORAGE_KEYS = {
  DNR_SYNC: 'grain:dnr_sync_v1',
  DEMO_STATE: 'grain:demo_state_v1',
  INCOGNITO_DISMISSED: 'grain:incognito_nudge_dismissed',
  LAST_TAB: 'grain:last_tab',
} as const;

export interface DnrSyncState {
  blocked_domains: string[];
  activePass: {
    id: string;
    expires_at: string;
    planned_seconds: number;
    started_at: string;
  } | null;
  floorExpiresAt: string | null;
  updatedAt: string;
}

export function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    typeof chrome.storage.local !== 'undefined'
  );
}

export async function storageGet<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T | undefined) ?? null;
  }
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return null;
}

export async function storageSet<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota errors in fallback
    }
  }
}

export async function storageRemove(key: string): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(key);
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(key);
  }
}

export const chromeSupabaseStorageAdapter: SupportedStorage = {
  async getItem(key: string): Promise<string | null> {
    if (hasChromeStorage()) {
      const result = await chrome.storage.local.get(key);
      const val = result[key];
      return typeof val === 'string' ? val : null;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null;
  },
  async setItem(key: string, value: string): Promise<void> {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [key]: value });
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  },
  async removeItem(key: string): Promise<void> {
    if (hasChromeStorage()) {
      await chrome.storage.local.remove(key);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  },
};

export async function notifyBackgroundSyncRules(syncState?: DnrSyncState): Promise<void> {
  if (syncState) {
    await storageSet(STORAGE_KEYS.DNR_SYNC, syncState);
  }
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      await chrome.runtime.sendMessage({ type: 'SYNC_RULES' });
    } catch {
      // background worker may be asleep or unavailable in test/browser preview
    }
  }
}
