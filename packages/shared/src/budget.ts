import {
  GRAIN_BOUNDS,
  MEME_MANIFEST,
  PRESET_BLOCK_SCREENS,
  type MediaKey,
} from './constants';
import type {
  BlockScreenItem,
  FocusHourWindow,
  ToneMode,
  UserNote,
} from './schemas';

export function clampDailyLimitSeconds(seconds: number): number {
  const clamped = Math.max(
    GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS,
    Math.min(GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS, Math.round(seconds))
  );
  // Snap to 15-minute steps when within onboarding/slider steps if desired,
  // while preserving exact valid values produced by Monday shrink ratchet.
  return clamped;
}

export function computeGroupWeeklyCapSeconds(
  dailyCapsSeconds: number[],
  groupCapPercent: number
): number {
  const clampedPct = Math.max(
    GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT,
    Math.min(GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT, Math.round(groupCapPercent))
  );
  const combinedWeekly = dailyCapsSeconds.reduce((sum, d) => sum + Math.max(0, d) * 7, 0);
  return Math.round((clampedPct / 100) * combinedWeekly);
}

export function computeMondayRatchet(
  currentDailySeconds: number,
  startingDailySeconds: number,
  priorWeekRemainingPersonalSeconds: number,
  priorWeekAllowanceSeconds: number,
  ratchetPercent: number
): number {
  const floor = Math.max(
    GRAIN_BOUNDS.RATCHET_MIN_FLOOR_SECONDS,
    Math.round(startingDailySeconds * GRAIN_BOUNDS.RATCHET_FLOOR_RATIO)
  );
  if (priorWeekRemainingPersonalSeconds <= 0 || ratchetPercent <= 0) {
    return Math.max(floor, currentDailySeconds);
  }
  const clampedRatchet = Math.min(GRAIN_BOUNDS.MAX_RATCHET_PERCENT, Math.max(0, ratchetPercent));
  const unusedRatio = Math.min(
    1,
    priorWeekRemainingPersonalSeconds / Math.max(1, priorWeekAllowanceSeconds)
  );
  const shrinkFraction = (clampedRatchet / 100) * unusedRatio;
  const nextDaily = Math.round(currentDailySeconds * (1 - shrinkFraction));
  return Math.max(floor, nextDaily);
}

export function getMaxAvailablePassSeconds(
  personalRemainingSeconds: number,
  groupRemainingSeconds: number | null
): number {
  const poolMin =
    groupRemainingSeconds === null
      ? personalRemainingSeconds
      : Math.min(personalRemainingSeconds, groupRemainingSeconds);
  return Math.max(0, Math.min(GRAIN_BOUNDS.MAX_PASS_SECONDS, Math.floor(poolMin)));
}

export function clampPassSeconds(
  requestedSeconds: number,
  personalRemainingSeconds: number,
  groupRemainingSeconds: number | null
): number | null {
  const maxAvailable = getMaxAvailablePassSeconds(
    personalRemainingSeconds,
    groupRemainingSeconds
  );
  if (maxAvailable < GRAIN_BOUNDS.MIN_PASS_SECONDS) {
    return null;
  }
  return Math.max(
    GRAIN_BOUNDS.MIN_PASS_SECONDS,
    Math.min(maxAvailable, Math.round(requestedSeconds))
  );
}

export function computeEarlyStopRefund(
  plannedSeconds: number,
  startedAtIso: string,
  stoppedAtIso: string
): { actualSeconds: number; refundSeconds: number } {
  const startedMs = Date.parse(startedAtIso);
  const stoppedMs = Date.parse(stoppedAtIso);
  const elapsedSeconds = Number.isFinite(startedMs) && Number.isFinite(stoppedMs)
    ? Math.floor(Math.max(0, stoppedMs - startedMs) / 1000)
    : plannedSeconds;
  const actualSeconds = Math.min(plannedSeconds, Math.max(1, elapsedSeconds));
  const refundSeconds = Math.max(0, plannedSeconds - actualSeconds);
  return { actualSeconds, refundSeconds };
}

export function formatDurationPill(totalSeconds: number, suffix = 'LEFT'): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  let core: string;
  if (hours > 0) {
    core = `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    core = `${minutes}m`;
  } else {
    core = `${seconds}s`;
  }
  return suffix ? `${core} ${suffix}` : core;
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatExactDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0 = Sun ... 6 = Sat
  hour: number;
  minute: number;
  second: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hourRaw = Number(map.hour ?? '0');
  return {
    year: Number(map.year ?? '1970'),
    month: Number(map.month ?? '1'),
    day: Number(map.day ?? '1'),
    weekday: WEEKDAY_MAP[map.weekday ?? 'Sun'] ?? 0,
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: Number(map.minute ?? '0'),
    second: Number(map.second ?? '0'),
  };
}

export function getLocalDateString(date: Date, timeZone: string): string {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function getMondayWeekStartDate(date: Date, timeZone: string): string {
  const p = getZonedParts(date, timeZone);
  const daysSinceMonday = (p.weekday + 6) % 7;
  const utcDate = new Date(Date.UTC(p.year, p.month - 1, p.day));
  utcDate.setUTCDate(utcDate.getUTCDate() - daysSinceMonday);
  return utcDate.toISOString().slice(0, 10);
}

export function isInFocusHours(
  now: Date,
  timeZone: string,
  schedules: readonly FocusHourWindow[]
): boolean {
  if (schedules.length === 0) return false;
  const p = getZonedParts(now, timeZone);
  const minuteOfDay = p.hour * 60 + p.minute;
  return schedules.some((w) => {
    if (w.endMinutes > w.startMinutes) {
      return (
        w.weekdays.includes(p.weekday) &&
        minuteOfDay >= w.startMinutes &&
        minuteOfDay < w.endMinutes
      );
    }
    // Overnight window: e.g. 22:00..06:00
    const prevWeekday = (p.weekday + 6) % 7;
    return (
      (w.weekdays.includes(p.weekday) && minuteOfDay >= w.startMinutes) ||
      (w.weekdays.includes(prevWeekday) && minuteOfDay < w.endMinutes)
    );
  });
}

export function getActiveFocusWindowEnd(
  now: Date,
  timeZone: string,
  schedules: readonly FocusHourWindow[]
): Date | null {
  if (schedules.length === 0) return null;
  const p = getZonedParts(now, timeZone);
  const minuteOfDay = p.hour * 60 + p.minute;
  let latestRemainingMs = 0;

  for (const w of schedules) {
    if (w.endMinutes > w.startMinutes) {
      if (
        w.weekdays.includes(p.weekday) &&
        minuteOfDay >= w.startMinutes &&
        minuteOfDay < w.endMinutes
      ) {
        const remainingMinutes = w.endMinutes - minuteOfDay;
        const remainingMs = remainingMinutes * 60_000 - p.second * 1000;
        if (remainingMs > latestRemainingMs) latestRemainingMs = remainingMs;
      }
    } else {
      const prevWeekday = (p.weekday + 6) % 7;
      if (w.weekdays.includes(p.weekday) && minuteOfDay >= w.startMinutes) {
        const remainingMinutes = 1440 - minuteOfDay + w.endMinutes;
        const remainingMs = remainingMinutes * 60_000 - p.second * 1000;
        if (remainingMs > latestRemainingMs) latestRemainingMs = remainingMs;
      } else if (w.weekdays.includes(prevWeekday) && minuteOfDay < w.endMinutes) {
        const remainingMinutes = w.endMinutes - minuteOfDay;
        const remainingMs = remainingMinutes * 60_000 - p.second * 1000;
        if (remainingMs > latestRemainingMs) latestRemainingMs = remainingMs;
      }
    }
  }

  return latestRemainingMs > 0 ? new Date(now.getTime() + latestRemainingMs) : null;
}

export function selectBlockScreenItem(
  toneMode: ToneMode,
  customNotes: readonly UserNote[],
  rng: () => number = Math.random
): BlockScreenItem {
  const presets = PRESET_BLOCK_SCREENS.filter((p) => p.tone === toneMode);
  const notes = customNotes.slice(0, GRAIN_BOUNDS.MAX_CUSTOM_NOTES);
  const totalCount = presets.length + notes.length;
  const idx = Math.min(totalCount - 1, Math.max(0, Math.floor(rng() * totalCount)));

  const pickRandomMeme = (): MediaKey => {
    const memeIdx = Math.min(
      MEME_MANIFEST.length - 1,
      Math.max(0, Math.floor(rng() * MEME_MANIFEST.length))
    );
    return MEME_MANIFEST[memeIdx]!.key;
  };

  if (idx < presets.length) {
    const preset = presets[idx]!;
    return {
      source: 'preset',
      sticker: toneMode === 'roast' ? 'ROAST' : 'SUPPORTIVE',
      mediaKey: preset.pinnedMediaKey ?? pickRandomMeme(),
      message: preset.message,
      attribution: preset.attribution,
    };
  }

  const note = notes[idx - presets.length]!;
  let attribution = '— Note to self';
  if (note.sender_id && note.sender_id !== note.recipient_id) {
    attribution = note.is_anonymous
      ? '— Anonymous'
      : `— ${note.sender_name?.trim() || 'Group Member'}`;
  }
  return {
    source: 'custom_note',
    sticker: 'NOTE',
    mediaKey: pickRandomMeme(),
    message: note.body,
    attribution,
  };
}

export type SafetyFloorStatus = 'available' | 'active' | 'paused_remaining' | 'exhausted';

export interface SafetyFloorState {
  status: SafetyFloorStatus;
  remainingSeconds: number;
}

export function evaluateSafetyFloorState(params: {
  floorUsedDate: string | null;
  floorRemainingSeconds: number;
  floorExpiresAt: string | null;
  localToday: string;
  nowMs?: number;
}): SafetyFloorState {
  const now = params.nowMs ?? Date.now();
  const expiresMs = params.floorExpiresAt ? Date.parse(params.floorExpiresAt) : NaN;
  if (Number.isFinite(expiresMs) && expiresMs > now) {
    return {
      status: 'active',
      remainingSeconds: Math.max(
        1,
        Math.min(GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS, Math.ceil((expiresMs - now) / 1000))
      ),
    };
  }

  if (params.floorUsedDate !== params.localToday) {
    return {
      status: 'available',
      remainingSeconds: GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS,
    };
  }

  const banked = Math.max(
    0,
    Math.min(GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS, Math.floor(params.floorRemainingSeconds))
  );
  if (banked > 0) {
    return {
      status: 'paused_remaining',
      remainingSeconds: banked,
    };
  }

  return {
    status: 'exhausted',
    remainingSeconds: 0,
  };
}
