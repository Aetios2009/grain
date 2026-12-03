import { defineBackground } from 'wxt/sandbox';
import { GRAIN_BOUNDS } from '@grain/shared';
import { buildDnrRules, isPassOrFloorUnlocked } from '../src/lib/dnrRules';
import { signInWithGooglePkce } from '../src/lib/auth';
import { STORAGE_KEYS, storageGet, storageSet, type DnrSyncState } from '../src/lib/storage';

const ALARM_PASS_EXPIRY = 'grain_pass_expiry';
const ALARM_FLOOR_EXPIRY = 'grain_floor_expiry';

async function readDnrSyncState(): Promise<DnrSyncState> {
  const stored = await storageGet<DnrSyncState>(STORAGE_KEYS.DNR_SYNC);
  if (stored) return stored;
  return {
    blocked_domains: [],
    activePass: null,
    floorExpiresAt: null,
    updatedAt: new Date().toISOString(),
  };
}

async function syncRulesAndAlarms(): Promise<DnrSyncState> {
  const nowMs = Date.now();
  const state = await readDnrSyncState();

  let dirty = false;
  let activePass = state.activePass;
  let floorExpiresAt = state.floorExpiresAt;

  if (activePass && Date.parse(activePass.expires_at) <= nowMs) {
    activePass = null;
    dirty = true;
  }
  if (floorExpiresAt && Date.parse(floorExpiresAt) <= nowMs) {
    floorExpiresAt = null;
    dirty = true;
  }

  const nextState: DnrSyncState = dirty
    ? { ...state, activePass, floorExpiresAt, updatedAt: new Date().toISOString() }
    : state;

  if (dirty) {
    await storageSet(STORAGE_KEYS.DNR_SYNC, nextState);
  }

  const isUnlocked = isPassOrFloorUnlocked(
    {
      activePassExpiresAt: nextState.activePass?.expires_at ?? null,
      floorExpiresAt: nextState.floorExpiresAt,
    },
    nowMs
  );

  const blockPageBaseUrl = chrome.runtime.getURL('/block.html');
  const nextRules = buildDnrRules({
    blockedDomains: nextState.blocked_domains,
    blockPageBaseUrl,
    isUnlocked,
  });

  if (chrome.declarativeNetRequest?.updateDynamicRules) {
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existingRules.map((r) => r.id);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules: nextRules,
    });
  }

  if (chrome.alarms) {
    await chrome.alarms.clear(ALARM_PASS_EXPIRY);
    await chrome.alarms.clear(ALARM_FLOOR_EXPIRY);

    if (nextState.activePass) {
      const when = Date.parse(nextState.activePass.expires_at);
      if (Number.isFinite(when) && when > nowMs) {
        chrome.alarms.create(ALARM_PASS_EXPIRY, { when });
      }
    }
    if (nextState.floorExpiresAt) {
      const when = Date.parse(nextState.floorExpiresAt);
      if (Number.isFinite(when) && when > nowMs) {
        chrome.alarms.create(ALARM_FLOOR_EXPIRY, { when });
      }
    }
  }

  return nextState;
}

type BackgroundMessage =
  | { type: 'SYNC_RULES' }
  | { type: 'GET_DNR_STATE' }
  | {
      type: 'START_PASS';
      pass: { id: string; expires_at: string; planned_seconds: number; started_at: string };
    }
  | { type: 'STOP_PASS' }
  | { type: 'USE_FLOOR'; expiresAt?: string }
  | { type: 'STOP_FLOOR' };

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    void syncRulesAndAlarms();
  });

  chrome.runtime.onStartup.addListener(() => {
    void syncRulesAndAlarms();
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_PASS_EXPIRY || alarm.name === ALARM_FLOOR_EXPIRY) {
      void syncRulesAndAlarms();
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[STORAGE_KEYS.DNR_SYNC]) {
      void syncRulesAndAlarms();
    }
  });

  chrome.runtime.onMessage.addListener((message: BackgroundMessage, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'SYNC_RULES') {
      void syncRulesAndAlarms().then((state) => sendResponse({ ok: true, state }));
      return true;
    }

    if (message.type === 'GET_DNR_STATE') {
      void syncRulesAndAlarms().then((state) => sendResponse({ ok: true, state }));
      return true;
    }

    if (message.type === 'START_PASS') {
      void (async () => {
        const current = await readDnrSyncState();
        const next: DnrSyncState = {
          ...current,
          activePass: message.pass,
          updatedAt: new Date().toISOString(),
        };
        await storageSet(STORAGE_KEYS.DNR_SYNC, next);
        const state = await syncRulesAndAlarms();
        sendResponse({ ok: true, state });
      })();
      return true;
    }

    if (message.type === 'STOP_PASS') {
      void (async () => {
        const current = await readDnrSyncState();
        const next: DnrSyncState = {
          ...current,
          activePass: null,
          updatedAt: new Date().toISOString(),
        };
        await storageSet(STORAGE_KEYS.DNR_SYNC, next);
        const state = await syncRulesAndAlarms();
        sendResponse({ ok: true, state });
      })();
      return true;
    }

    if (message.type === 'USE_FLOOR') {
      void (async () => {
        const current = await readDnrSyncState();
        const expiresAt =
          message.expiresAt ??
          new Date(Date.now() + GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS * 1000).toISOString();
        const next: DnrSyncState = {
          ...current,
          floorExpiresAt: expiresAt,
          updatedAt: new Date().toISOString(),
        };
        await storageSet(STORAGE_KEYS.DNR_SYNC, next);
        const state = await syncRulesAndAlarms();
        sendResponse({ ok: true, state });
      })();
      return true;
    }

    if (message.type === 'STOP_FLOOR') {
      void (async () => {
        const current = await readDnrSyncState();
        const next: DnrSyncState = {
          ...current,
          floorExpiresAt: null,
          updatedAt: new Date().toISOString(),
        };
        await storageSet(STORAGE_KEYS.DNR_SYNC, next);
        const state = await syncRulesAndAlarms();
        sendResponse({ ok: true, state });
      })();
      return true;
    }

    if (message.type === 'SIGN_IN_GOOGLE') {
      void (async () => {
        try {
          const res = await signInWithGooglePkce();
          sendResponse(res);
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Google sign-in failed.',
          });
        }
      })();
      return true;
    }

    return false;
  });

  void syncRulesAndAlarms();
});
