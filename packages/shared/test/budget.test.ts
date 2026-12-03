import { describe, expect, it } from 'vitest';
import {
  clampDailyLimitSeconds,
  clampPassSeconds,
  computeEarlyStopRefund,
  computeGroupWeeklyCapSeconds,
  computeMondayRatchet,
  evaluateSafetyFloorState,
  formatCountdown,
  formatDurationPill,
  getActiveFocusWindowEnd,
  getLocalDateString,
  getMondayWeekStartDate,
  isInFocusHours,
  selectBlockScreenItem,
} from '../src/budget';
import { GRAIN_BOUNDS, MEME_MANIFEST } from '../src/constants';
import type { FocusHourWindow, UserNote } from '../src/schemas';

describe('budget & dual-clock math', () => {
  it('clamps daily limit strictly to 30m–4h (1800s–14400s)', () => {
    expect(clampDailyLimitSeconds(600)).toBe(GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS);
    expect(clampDailyLimitSeconds(1800)).toBe(1800);
    expect(clampDailyLimitSeconds(5400)).toBe(5400);
    expect(clampDailyLimitSeconds(20000)).toBe(GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS);
  });

  it('computes Group Weekly Cap = (50%..80%) * sum(daily_cap * 7)', () => {
    // Two members with 1h/day (3600s) and 2h/day (7200s): combined weekly = (3600+7200)*7 = 75600s
    expect(computeGroupWeeklyCapSeconds([3600, 7200], 50)).toBe(37800);
    expect(computeGroupWeeklyCapSeconds([3600, 7200], 70)).toBe(52920);
    expect(computeGroupWeeklyCapSeconds([3600, 7200], 80)).toBe(60480);
    // Clamps out-of-range percentages safely
    expect(computeGroupWeeklyCapSeconds([3600], 10)).toBe(12600);
    expect(computeGroupWeeklyCapSeconds([3600], 95)).toBe(20160);
  });

  it('applies Monday 0%–25% shrink ratchet and respects the 50% hard floor (min 15m)', () => {
    // 100% unused at 25% ratchet -> shrinks 25%
    expect(computeMondayRatchet(3600, 3600, 3600, 3600, 25)).toBe(2700);
    // 50% unused at 20% ratchet -> shrinks 10%
    expect(computeMondayRatchet(3600, 3600, 1800, 3600, 20)).toBe(3240);
    // Zero remaining or 0% ratchet -> no shrink
    expect(computeMondayRatchet(3600, 3600, 0, 3600, 25)).toBe(3600);
    expect(computeMondayRatchet(3600, 3600, 3600, 3600, 0)).toBe(3600);
    // Hard 50% floor: starting 3600 -> never goes below 1800
    expect(computeMondayRatchet(1900, 3600, 1900, 1900, 25)).toBe(1800);
    // Starting at 30m (1800s) -> 50% floor is 900s (15m)
    expect(computeMondayRatchet(1000, 1800, 1000, 1000, 25)).toBe(900);
  });

  it('clamps pass requests to 60..1200 and min(personal, group)', () => {
    expect(clampPassSeconds(60, 500, 1000)).toBe(60);
    expect(clampPassSeconds(1500, 3600, 3600)).toBe(1200);
    expect(clampPassSeconds(900, 420, 1000)).toBe(420);
    expect(clampPassSeconds(900, 1000, 240)).toBe(240);
    expect(clampPassSeconds(300, 45, 1000)).toBeNull();
    expect(clampPassSeconds(300, 1000, 30)).toBeNull();
  });

  it('computes early-stop refunds accurately with minimum 1s actual duration', () => {
    expect(
      computeEarlyStopRefund(600, '2026-12-03T10:00:00.000Z', '2026-12-03T10:03:20.000Z')
    ).toEqual({ actualSeconds: 200, refundSeconds: 400 });

    expect(
      computeEarlyStopRefund(600, '2026-12-03T10:00:00.000Z', '2026-12-03T10:00:00.200Z')
    ).toEqual({ actualSeconds: 1, refundSeconds: 599 });

    expect(
      computeEarlyStopRefund(600, '2026-12-03T10:00:00.000Z', '2026-12-03T10:15:00.000Z')
    ).toEqual({ actualSeconds: 600, refundSeconds: 0 });
  });

  it('formats duration pills and tabular countdowns cleanly', () => {
    expect(formatDurationPill(42120, 'LEFT')).toBe('11h 42m LEFT');
    expect(formatDurationPill(4680, 'LEFT TODAY')).toBe('1h 18m LEFT TODAY');
    expect(formatDurationPill(720, 'LEFT')).toBe('12m LEFT');
    expect(formatCountdown(299)).toBe('04:59');
    expect(formatCountdown(462)).toBe('07:42');
  });

  it('evaluates timezones, Monday week boundaries, and Focus Hour windows', () => {
    // 2026-12-03 is a Thursday in America/Los_Angeles -> Monday is 2026-11-30
    const thursMorningLA = new Date('2026-12-03T17:30:00.000Z'); // 09:30 AM PST
    expect(getLocalDateString(thursMorningLA, 'America/Los_Angeles')).toBe('2026-12-03');
    expect(getMondayWeekStartDate(thursMorningLA, 'America/Los_Angeles')).toBe('2026-11-30');

    const schedules: FocusHourWindow[] = [
      { id: 'work', weekdays: [1, 2, 3, 4, 5], startMinutes: 9 * 60, endMinutes: 17 * 60 },
    ];
    expect(isInFocusHours(thursMorningLA, 'America/Los_Angeles', schedules)).toBe(true);
    const end = getActiveFocusWindowEnd(thursMorningLA, 'America/Los_Angeles', schedules);
    expect(end).not.toBeNull();
    expect(Math.round((end!.getTime() - thursMorningLA.getTime()) / 60000)).toBe(450);

    const thursEveningLA = new Date('2026-12-04T02:30:00.000Z'); // 18:30 PST Thursday
    expect(isInFocusHours(thursEveningLA, 'America/Los_Angeles', schedules)).toBe(false);
  });

  it('selects block screen items with equal 1/(3+K) weight and pins 01_zuck_smile to Roast #1', () => {
    const notes: UserNote[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `00000000-0000-0000-0000-00000000000${idx}`,
      recipient_id: '00000000-0000-0000-0000-000000000001',
      sender_id: '00000000-0000-0000-0000-000000000001',
      is_anonymous: false,
      body: `Custom note ${idx + 1}`,
      created_at: '2026-12-03T00:00:00.000Z',
    }));

    // Index 0 -> Roast #1 must always pin 01_zuck_smile
    const roastFirst = selectBlockScreenItem('roast', notes, () => 0);
    expect(roastFirst.source).toBe('preset');
    expect(roastFirst.mediaKey).toBe('01_zuck_smile');
    expect(roastFirst.attribution).toBe('— Roast Mode');

    // Pool is capped at 3 + 9 = 12 items; r=0.999 picks 9th custom note (index 11)
    const lastPool = selectBlockScreenItem('roast', notes, () => 0.999);
    expect(lastPool.source).toBe('custom_note');
    expect(lastPool.message).toBe('Custom note 9');
    expect(lastPool.attribution).toBe('— Note to self');
    expect(MEME_MANIFEST.some((m) => m.key === lastPool.mediaKey)).toBe(true);
  });

  it('tracks 5-minute safety floor pause/resume bank and daily exhaustion cleanly', () => {
    const today = '2026-12-03';
    const now = Date.parse('2026-12-03T12:00:00.000Z');
    expect(
      evaluateSafetyFloorState({
        floorUsedDate: null,
        floorRemainingSeconds: 300,
        floorExpiresAt: null,
        localToday: today,
        nowMs: now,
      })
    ).toEqual({ status: 'available', remainingSeconds: 300 });

    expect(
      evaluateSafetyFloorState({
        floorUsedDate: today,
        floorRemainingSeconds: 0,
        floorExpiresAt: '2026-12-03T12:03:20.000Z',
        localToday: today,
        nowMs: now,
      })
    ).toEqual({ status: 'active', remainingSeconds: 200 });

    expect(
      evaluateSafetyFloorState({
        floorUsedDate: today,
        floorRemainingSeconds: 185,
        floorExpiresAt: null,
        localToday: today,
        nowMs: now,
      })
    ).toEqual({ status: 'paused_remaining', remainingSeconds: 185 });

    expect(
      evaluateSafetyFloorState({
        floorUsedDate: today,
        floorRemainingSeconds: 0,
        floorExpiresAt: null,
        localToday: today,
        nowMs: now,
      })
    ).toEqual({ status: 'exhausted', remainingSeconds: 0 });
  });
});
