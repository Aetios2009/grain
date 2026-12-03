import {
  GRAIN_BOUNDS,
  MEME_MANIFEST,
  PRESET_BLOCK_SCREENS,
  selectBlockScreenItem,
  type UserNote,
} from '@grain/shared';
import { describe, expect, it } from 'vitest';
import {
  DNR_RULE_ID_BASE,
  buildDnrRules,
  isPassOrFloorUnlocked,
  normalizeDomain,
  normalizeDomainList,
  parseBlockPageParams,
  urlMatchesBlockedDomains,
} from '../src/lib/dnrRules';

describe('extensionHelpers: domain normalization & matching', () => {
  it('normalizes URLs, subdomains, ports, and duplicates cleanly', () => {
    expect(normalizeDomain('HTTPS://www.Instagram.com/reels/123?foo=bar')).toBe('instagram.com');
    expect(normalizeDomain('tiktok.com:443/')).toBe('tiktok.com');
    expect(normalizeDomain('not-a-domain')).toBeNull();
    expect(
      normalizeDomainList(['https://www.instagram.com', 'instagram.com', 'x.com', 'bad'])
    ).toEqual(['instagram.com', 'x.com']);
  });

  it('matches root domains and subdomains without false-prefix matches', () => {
    const blocked = ['instagram.com', 'x.com'];
    expect(urlMatchesBlockedDomains('https://www.instagram.com/explore', blocked)).toBe(
      'instagram.com'
    );
    expect(urlMatchesBlockedDomains('https://m.x.com/home', blocked)).toBe('x.com');
    expect(urlMatchesBlockedDomains('https://myinstagram.com', blocked)).toBeNull();
    expect(urlMatchesBlockedDomains('chrome://extensions', blocked)).toBeNull();
  });
});

describe('extensionHelpers: declarativeNetRequest rule generation', () => {
  const baseUrl = 'chrome-extension://abcdefghijklmnop/block.html';

  it('generates redirect rules with regexSubstitution when locked', () => {
    const rules = buildDnrRules({
      blockedDomains: ['instagram.com', 'https://www.tiktok.com/'],
      blockPageBaseUrl: baseUrl,
      isUnlocked: false,
    });

    expect(rules).toHaveLength(2);
    expect(rules[0]?.id).toBe(DNR_RULE_ID_BASE);
    expect(rules[0]?.action.type).toBe('redirect');
    expect(rules[0]?.action.redirect?.regexSubstitution).toBe(
      `${baseUrl}?domain=instagram.com&target=\\0`
    );
    expect(rules[0]?.condition.resourceTypes).toEqual(['main_frame']);
    expect(rules[0]?.condition.regexFilter).toContain('instagram\\.com');
    expect(rules[1]?.id).toBe(DNR_RULE_ID_BASE + 1);
  });

  it('returns zero rules when an active pass or safety floor unlocks access', () => {
    const rules = buildDnrRules({
      blockedDomains: ['instagram.com', 'x.com'],
      blockPageBaseUrl: baseUrl,
      isUnlocked: true,
    });
    expect(rules).toEqual([]);
  });

  it('evaluates pass & safety floor expiry timestamps accurately', () => {
    const now = Date.parse('2026-04-12T10:00:00.000Z');
    expect(
      isPassOrFloorUnlocked(
        {
          activePassExpiresAt: '2026-04-12T10:05:00.000Z',
          floorExpiresAt: null,
        },
        now
      )
    ).toBe(true);

    expect(
      isPassOrFloorUnlocked(
        {
          activePassExpiresAt: '2026-04-12T09:59:59.000Z',
          floorExpiresAt: '2026-04-12T10:04:00.000Z',
        },
        now
      )
    ).toBe(true);

    expect(
      isPassOrFloorUnlocked(
        {
          activePassExpiresAt: '2026-04-12T09:59:59.000Z',
          floorExpiresAt: '2026-04-12T10:00:00.000Z',
        },
        now
      )
    ).toBe(false);
  });

  it('parses block.html domain and raw target URL including query ampersands', () => {
    const parsed = parseBlockPageParams(
      '?domain=youtube.com&target=https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s'
    );
    expect(parsed.domain).toBe('youtube.com');
    expect(parsed.target).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
  });
});

describe('extensionHelpers: block-screen selection (12-item pool)', () => {
  const validMediaKeys = new Set(MEME_MANIFEST.map((m) => m.key));

  it('pins 01_zuck_smile to the first Roast preset screen and draws valid memes', () => {
    const roastFirst = selectBlockScreenItem('roast', [], () => 0);
    expect(roastFirst.source).toBe('preset');
    expect(roastFirst.sticker).toBe('ROAST');
    expect(roastFirst.mediaKey).toBe('01_zuck_smile');
    expect(roastFirst.message).toBe(PRESET_BLOCK_SCREENS[0]?.message);

    const supportive = selectBlockScreenItem('supportive', [], () => 0.5);
    expect(supportive.source).toBe('preset');
    expect(supportive.sticker).toBe('SUPPORTIVE');
    expect(validMediaKeys.has(supportive.mediaKey)).toBe(true);
  });

  it('selects custom notes with equal weight up to 9 notes and formats attribution', () => {
    const notes: UserNote[] = [
      {
        id: 'n1',
        recipient_id: '11111111-1111-4111-8111-111111111111',
        sender_id: '22222222-2222-4222-8222-222222222222',
        sender_name: 'Maya',
        is_anonymous: false,
        body: 'Close it now!',
        created_at: '2026-04-12T08:00:00.000Z',
      },
      {
        id: 'n2',
        recipient_id: '11111111-1111-4111-8111-111111111111',
        sender_id: '33333333-3333-4333-8333-333333333333',
        sender_name: 'Leo',
        is_anonymous: true,
        body: 'Go drink water.',
        created_at: '2026-04-12T09:00:00.000Z',
      },
      {
        id: 'n3',
        recipient_id: '11111111-1111-4111-8111-111111111111',
        sender_id: '11111111-1111-4111-8111-111111111111',
        sender_name: 'Alex',
        is_anonymous: false,
        body: 'Finish the build first.',
        created_at: '2026-04-12T10:00:00.000Z',
      },
    ];

    // 3 presets + 3 notes = 6 total items; rng 0.55 => index 3 => first custom note
    const pickedGroup = selectBlockScreenItem('roast', notes, () => 0.55);
    expect(pickedGroup.source).toBe('custom_note');
    expect(pickedGroup.sticker).toBe('NOTE');
    expect(pickedGroup.attribution).toBe('— Maya');
    expect(validMediaKeys.has(pickedGroup.mediaKey)).toBe(true);

    const pickedAnon = selectBlockScreenItem('roast', notes, () => 0.7);
    expect(pickedAnon.attribution).toBe('— Anonymous');

    const pickedSelf = selectBlockScreenItem('roast', notes, () => 0.9);
    expect(pickedSelf.attribution).toBe('— Note to self');
    expect(GRAIN_BOUNDS.MAX_CUSTOM_NOTES).toBe(9);
  });
});
