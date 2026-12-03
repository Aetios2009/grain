import { describe, expect, it } from 'vitest';
import {
  aggregateMemberStats,
  evaluateGroupWeekRolloverStreak,
  evaluatePersonalDayRolloverStreak,
} from '../src/stats';

describe('statistics aggregation & streaks', () => {
  const members = [
    { userId: 'u1', displayName: 'Maya', avatarUrl: null, orbColor: '#00C2FF' },
    { userId: 'u2', displayName: 'Leo', avatarUrl: null, orbColor: '#FF5C00' },
    { userId: 'u3', displayName: 'Sam', avatarUrl: null, orbColor: '#10B981' },
  ];

  // Thursday Dec 3, 2026 12:00 PST (20:00 UTC)
  const now = new Date('2026-12-03T20:00:00.000Z');
  const tz = 'America/Los_Angeles';

  const orbs = [
    { user_id: 'u1', duration_seconds: 300, created_at: '2026-12-03T18:00:00.000Z' }, // today
    { user_id: 'u2', duration_seconds: 900, created_at: '2026-12-03T17:00:00.000Z' }, // today
    { user_id: 'u1', duration_seconds: 600, created_at: '2026-12-01T18:00:00.000Z' }, // this week (Tue)
    { user_id: 'u3', duration_seconds: 1200, created_at: '2026-11-20T18:00:00.000Z' }, // last month
  ];

  it('sorts members least-to-most used across Today, Week, Month, and All Time', () => {
    const today = aggregateMemberStats(members, orbs, 'today', tz, now);
    expect(today.map((r) => [r.userId, r.totalSeconds, r.isLeastUsed])).toEqual([
      ['u3', 0, true],
      ['u1', 300, false],
      ['u2', 900, false],
    ]);

    const week = aggregateMemberStats(members, orbs, 'week', tz, now);
    expect(week.map((r) => [r.userId, r.totalSeconds])).toEqual([
      ['u3', 0],
      ['u2', 900],
      ['u1', 900],
    ]);

    const all = aggregateMemberStats(members, orbs, 'all', tz, now);
    expect(all.map((r) => [r.userId, r.totalSeconds])).toEqual([
      ['u2', 900],
      ['u1', 900],
      ['u3', 1200],
    ]);
  });

  it('evaluates personal and group streaks cleanly', () => {
    expect(evaluatePersonalDayRolloverStreak(4, 120)).toBe(5);
    expect(evaluatePersonalDayRolloverStreak(4, -1)).toBe(0);
    expect(evaluateGroupWeekRolloverStreak(2, 600, 3)).toBe(3);
    expect(evaluateGroupWeekRolloverStreak(2, 600, 1)).toBe(0);
  });
});
