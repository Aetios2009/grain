import { getLocalDateString, getMondayWeekStartDate, getZonedParts } from './budget';
import type { RankedMemberStat, SessionOrb, StatsTimeframe } from './schemas';

export interface MemberProfileLite {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  orbColor: string;
}

export function getTimeframeCutoffMs(
  timeframe: StatsTimeframe,
  timeZone: string,
  now: Date = new Date()
): number {
  if (timeframe === 'all') return 0;

  if (timeframe === 'today') {
    const localDay = getLocalDateString(now, timeZone);
    return localDateMidnightUtcEstimate(localDay, timeZone, now);
  }

  if (timeframe === 'week') {
    const monday = getMondayWeekStartDate(now, timeZone);
    return localDateMidnightUtcEstimate(monday, timeZone, now);
  }

  // 'month': 1st of current local month
  const p = getZonedParts(now, timeZone);
  const firstOfMonth = `${p.year}-${String(p.month).padStart(2, '0')}-01`;
  return localDateMidnightUtcEstimate(firstOfMonth, timeZone, now);
}

function localDateMidnightUtcEstimate(
  yyyyMmDd: string,
  timeZone: string,
  referenceNow: Date
): number {
  const [yStr, mStr, dStr] = yyyyMmDd.split('-');
  const targetUtcMidnight = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr), 0, 0, 0);
  const p = getZonedParts(referenceNow, timeZone);
  const refLocalAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const tzOffsetMs = refLocalAsUtc - referenceNow.getTime();
  return targetUtcMidnight - tzOffsetMs;
}

export function aggregateMemberStats(
  members: readonly MemberProfileLite[],
  orbs: readonly Pick<SessionOrb, 'user_id' | 'duration_seconds' | 'created_at'>[],
  timeframe: StatsTimeframe,
  timeZone: string,
  now: Date = new Date()
): RankedMemberStat[] {
  const cutoffMs = getTimeframeCutoffMs(timeframe, timeZone, now);
  const totals = new Map<string, { seconds: number; count: number }>();

  for (const m of members) {
    totals.set(m.userId, { seconds: 0, count: 0 });
  }

  for (const orb of orbs) {
    const createdMs = Date.parse(orb.created_at);
    if (!Number.isFinite(createdMs) || createdMs < cutoffMs) continue;
    const entry = totals.get(orb.user_id);
    if (!entry) continue;
    entry.seconds += orb.duration_seconds;
    entry.count += 1;
  }

  const sorted = [...members]
    .map((m) => {
      const agg = totals.get(m.userId) ?? { seconds: 0, count: 0 };
      return {
        userId: m.userId,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        orbColor: m.orbColor,
        totalSeconds: agg.seconds,
        sessionCount: agg.count,
      };
    })
    .sort(
      (a, b) =>
        a.totalSeconds - b.totalSeconds ||
        a.sessionCount - b.sessionCount ||
        a.displayName.localeCompare(b.displayName)
    );

  return sorted.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    isLeastUsed: idx === 0,
  }));
}

export function evaluatePersonalDayRolloverStreak(
  currentStreak: number,
  personalRemainingSeconds: number
): number {
  return personalRemainingSeconds >= 0 ? currentStreak + 1 : 0;
}

export function evaluateGroupWeekRolloverStreak(
  currentGroupStreak: number,
  groupRemainingSeconds: number,
  activeMemberCount: number
): number {
  if (activeMemberCount < 2 || groupRemainingSeconds < 0) {
    return 0;
  }
  return currentGroupStreak + 1;
}
