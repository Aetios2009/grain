export interface DnrRuleInput {
  blockedDomains: readonly string[];
  blockPageBaseUrl: string;
  isUnlocked: boolean;
}

export interface DnrLockStateInput {
  activePassExpiresAt?: string | null;
  floorExpiresAt?: string | null;
}

export const DNR_RULE_ID_BASE = 1001;

export function normalizeDomain(raw: string): string | null {
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  cleaned = cleaned.replace(/^[a-z]+:\/\//i, '');
  cleaned = cleaned.split('/')[0] ?? '';
  cleaned = cleaned.split('?')[0] ?? '';
  cleaned = cleaned.split('#')[0] ?? '';
  cleaned = cleaned.split(':')[0] ?? '';
  cleaned = cleaned.replace(/^www\./, '');
  cleaned = cleaned.replace(/\.+$/, '');

  if (!cleaned || !cleaned.includes('.')) return null;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function normalizeDomainList(domains: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const d of domains) {
    const norm = normalizeDomain(d);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  }
  return result;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isPassOrFloorUnlocked(
  state: DnrLockStateInput,
  nowMs: number = Date.now()
): boolean {
  if (state.activePassExpiresAt) {
    const passExp = Date.parse(state.activePassExpiresAt);
    if (Number.isFinite(passExp) && passExp > nowMs) {
      return true;
    }
  }
  if (state.floorExpiresAt) {
    const floorExp = Date.parse(state.floorExpiresAt);
    if (Number.isFinite(floorExp) && floorExp > nowMs) {
      return true;
    }
  }
  return false;
}

export function urlMatchesBlockedDomains(
  url: string,
  blockedDomains: readonly string[]
): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    for (const rawDomain of blockedDomains) {
      const domain = normalizeDomain(rawDomain);
      if (!domain) continue;
      if (host === domain || host.endsWith(`.${domain}`)) {
        return domain;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function buildDnrRules({
  blockedDomains,
  blockPageBaseUrl,
  isUnlocked,
}: DnrRuleInput): chrome.declarativeNetRequest.Rule[] {
  if (isUnlocked) return [];
  const normalized = normalizeDomainList(blockedDomains);
  if (normalized.length === 0) return [];

  const cleanBase = blockPageBaseUrl.split('?')[0] ?? blockPageBaseUrl;

  return normalized.map((domain, index) => ({
    id: DNR_RULE_ID_BASE + index,
    priority: 1,
    action: {
      type: 'redirect' as chrome.declarativeNetRequest.RuleActionType,
      redirect: {
        regexSubstitution: `${cleanBase}?domain=${encodeURIComponent(domain)}&target=\\0`,
      },
    },
    condition: {
      regexFilter: `^https?://([a-z0-9-]+\\.)*${escapeRegex(domain)}(:[0-9]+)?([/?#].*)?$`,
      resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType],
    },
  }));
}

export function parseBlockPageParams(search: string): {
  domain: string | null;
  target: string | null;
} {
  if (!search) return { domain: null, target: null };
  const query = search.startsWith('?') ? search.slice(1) : search;

  let domain: string | null = null;
  const domainMatch = query.match(/(?:^|&)domain=([^&]*)/);
  if (domainMatch && domainMatch[1]) {
    try {
      domain = normalizeDomain(decodeURIComponent(domainMatch[1])) ?? decodeURIComponent(domainMatch[1]);
    } catch {
      domain = domainMatch[1];
    }
  }

  let target: string | null = null;
  const targetIdx = query.indexOf('target=');
  if (targetIdx >= 0) {
    const rawTarget = query.slice(targetIdx + 'target='.length);
    if (rawTarget) {
      let candidate = rawTarget;
      if (/^https?%3A/i.test(rawTarget)) {
        try {
          candidate = decodeURIComponent(rawTarget);
        } catch {
          candidate = rawTarget;
        }
      }
      if (/^https?:\/\//i.test(candidate)) {
        target = candidate;
      }
    }
  }

  return { domain, target };
}
