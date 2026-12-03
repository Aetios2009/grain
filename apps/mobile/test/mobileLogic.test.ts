import { describe, expect, it } from 'vitest';
import {
  GRAIN_BOUNDS,
  MEME_MANIFEST,
  PRESET_BLOCK_SCREENS,
  selectBlockScreenItem,
} from '@grain/shared';
import {
  MEME_ASSET_LOADERS,
  getMemeAsset,
  verifyAllManifestMemesMapped,
} from '../src/assets/memeMap';
import {
  createDemoInitialState,
  grainReducers,
} from '../src/services/grainStore';
import { PUSH_PERMISSION_RATIONALE } from '../src/services/push';
import { shieldBridge } from '../src/services/shieldBridge';

describe('Meme Manifest & Block-Screen Selection', () => {
  it('maps every MEME_MANIFEST key in memeMap.ts without missing entries', () => {
    expect(MEME_MANIFEST).toHaveLength(10);
    expect(verifyAllManifestMemesMapped()).toBe(true);
    for (const meta of MEME_MANIFEST) {
      expect(typeof MEME_ASSET_LOADERS[meta.key]).toBe('function');
      // Safe loader never throws even before sync:memes copies WebP binaries
      expect(() => getMemeAsset(meta.key)).not.toThrow();
    }
  });

  it('pins 01_zuck_smile to Roast #1 and selects custom notes with proper attribution', () => {
    const roastFirst = selectBlockScreenItem('roast', [], () => 0);
    expect(roastFirst.source).toBe('preset');
    expect(roastFirst.sticker).toBe('ROAST');
    expect(roastFirst.mediaKey).toBe('01_zuck_smile');
    expect(roastFirst.attribution).toBe('— Roast Mode');

    const demo = createDemoInitialState(new Date('2026-12-03T18:00:00Z'));
    // With 3 presets + 2 custom notes = 5 items, rng=0.65 selects index 3 (first note)
    const pickedNote = selectBlockScreenItem('roast', demo.notes, () => 0.65);
    expect(pickedNote.source).toBe('custom_note');
    expect(pickedNote.sticker).toBe('NOTE');
    expect(pickedNote.attribution).toBe('— Maya');
    expect(MEME_MANIFEST.some((m) => m.key === pickedNote.mediaKey)).toBe(true);
    expect(PRESET_BLOCK_SCREENS.filter((p) => p.tone === 'supportive')).toHaveLength(3);
  });

  it('uses the mandatory OS notification permission rationale string', () => {
    expect(PUSH_PERMISSION_RATIONALE).toBe(
      'Used to receive and approve group requests.'
    );
  });
});

describe('Grain Mobile Store State Transitions', () => {
  it('starts a pass outside Focus Hours, deducts both clocks, logs silently, and refunds on Stop Early', () => {
    // 2026-12-03 22:00 UTC = 14:00 PST (outside 09:00-12:00 Focus Hours)
    const startTime = new Date('2026-12-03T22:00:00Z');
    const initial = createDemoInitialState(startTime);
    const startPersonal = initial.user.personal_remaining_seconds;
    const startGroup = initial.group!.group_remaining_seconds;
    const initialOrbCount = initial.orbs.length;

    const { nextState: activeState, error } = grainReducers.startPass(
      initial,
      600, // 10 minutes
      'quick_dm',
      null,
      startTime
    );

    expect(error).toBeUndefined();
    expect(activeState.activePass).not.toBeNull();
    expect(activeState.user.personal_remaining_seconds).toBe(startPersonal - 600);
    expect(activeState.group!.group_remaining_seconds).toBe(startGroup - 600);
    expect(activeState.chatEvents.at(-1)?.event_type).toBe('unlock_log');

    // Reject a second concurrent pass while one is active
    const dup = grainReducers.startPass(activeState, 300, 'work_school', null, startTime);
    expect(dup.error).toBeTruthy();

    // Stop Early after 2m (120s) -> refunds 480s and drops a 120s orb
    const stopTime = new Date(startTime.getTime() + 120_000);
    const stopped = grainReducers.finalizeOrStopPass(activeState, true, stopTime);
    expect(stopped.activePass).toBeNull();
    expect(stopped.user.personal_remaining_seconds).toBe(startPersonal - 120);
    expect(stopped.group!.group_remaining_seconds).toBe(startGroup - 120);
    expect(stopped.orbs).toHaveLength(initialOrbCount + 1);
    expect(stopped.orbs.at(-1)?.duration_seconds).toBe(120);
  });

  it('blocks normal startPass during Group Focus Hours', () => {
    // Thursday 10:00 America/Los_Angeles (18:00 UTC) -> inside 09:00-12:00 Focus Hours
    const focusTime = new Date('2026-12-03T18:00:00Z');
    const initial = createDemoInitialState(focusTime);
    initial.user.timezone = 'America/Los_Angeles';
    initial.group!.timezone = 'America/Los_Angeles';

    const res = grainReducers.startPass(initial, 300, 'just_bored', null, focusTime);
    expect(res.error).toContain('Focus Hours');
    expect(res.nextState.activePass).toBeNull();
  });

  it('enforces 1x/day untracked 5-Minute Safety Floor with early-stop banking and zero clock deduction', () => {
    const now = new Date('2026-12-03T22:00:00Z');
    const initial = createDemoInitialState(now);

    const first = grainReducers.triggerSafetyFloor(initial, now);
    expect(first.error).toBeUndefined();
    expect(first.nextState.floorExpiresAtMs).toBe(
      now.getTime() + GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS * 1000
    );
    expect(first.nextState.user.personal_remaining_seconds).toBe(
      initial.user.personal_remaining_seconds
    );
    expect(first.nextState.group!.group_remaining_seconds).toBe(
      initial.group!.group_remaining_seconds
    );
    expect(first.nextState.orbs).toHaveLength(initial.orbs.length);

    // Stopping early after 60s banks the remaining 240s for later today
    const afterOneMin = new Date(now.getTime() + 60_000);
    const stopped = grainReducers.stopSafetyFloorEarly(first.nextState, afterOneMin);
    expect(stopped.error).toBeUndefined();
    expect(stopped.remainingSeconds).toBe(240);
    expect(stopped.nextState.floorExpiresAtMs).toBeNull();
    expect(stopped.nextState.user.floor_remaining_seconds).toBe(240);

    // Resuming later grants only the remaining 240s
    const resumedAt = new Date(now.getTime() + 120_000);
    const resumed = grainReducers.triggerSafetyFloor(stopped.nextState, resumedAt);
    expect(resumed.error).toBeUndefined();
    expect(resumed.nextState.floorExpiresAtMs).toBe(resumedAt.getTime() + 240_000);

    // Once expired and exhausted today, another request same day is rejected
    const expiredAt = new Date(resumedAt.getTime() + 245_000);
    const exhaustedState = { ...resumed.nextState, floorExpiresAtMs: null };
    const second = grainReducers.triggerSafetyFloor(exhaustedState, expiredAt);
    expect(second.error).toContain('already used today');
  });

  it('enforces the 9-note cap per user and resolves Tier-2 votes cleanly', () => {
    const now = new Date('2026-12-03T22:00:00Z');
    let state = createDemoInitialState(now);

    // Demo starts with 2 notes; add 7 more -> reaches 9/9
    for (let i = 0; i < 7; i++) {
      const res = grainReducers.addNote(state, state.user.id, `Self note #${i}`, false, now);
      expect(res.error).toBeUndefined();
      state = res.nextState;
    }
    expect(state.notes).toHaveLength(9);

    // 10th note rejected
    const tenth = grainReducers.addNote(state, state.user.id, 'Overflow note', false, now);
    expect(tenth.error).toContain('9/9');

    // Cast Tier-2 approve vote on Leo's pending app_swap request
    const pendingReq = state.voteRequests.find((v) => v.status === 'pending')!;
    const afterVote = grainReducers.castVote(state, pendingReq.id, 'approve', now);
    expect(afterVote.voteRequests.find((v) => v.id === pendingReq.id)?.status).toBe('approved');
  });

  it('merges full installed app lists without truncation and filters by label or packageName', () => {
    const mockPhoneApps = Array.from({ length: 30 }, (_, idx) => ({
      packageName: `com.example.app${idx + 1}`,
      label: `Phone App ${String(idx + 1).padStart(2, '0')}`,
    }));
    mockPhoneApps.push({ packageName: 'tv.twitch.android.app', label: 'Twitch' });

    const allMerged = shieldBridge.mergeAndFilterApps(
      mockPhoneApps,
      ['com.custom.synced'],
      ''
    );
    expect(allMerged).toHaveLength(32);
    expect(allMerged[0]?.packageName).toBe('com.custom.synced');

    const byLabel = shieldBridge.mergeAndFilterApps(mockPhoneApps, [], 'twitch');
    expect(byLabel).toEqual([
      { packageName: 'tv.twitch.android.app', label: 'Twitch' },
    ]);

    const byPkg = shieldBridge.mergeAndFilterApps(mockPhoneApps, [], 'app25');
    expect(byPkg).toEqual([
      { packageName: 'com.example.app25', label: 'Phone App 25' },
    ]);
  });
});
