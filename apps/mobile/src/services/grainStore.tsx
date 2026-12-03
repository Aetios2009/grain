import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAT_MICROCOPY,
  GRAIN_BOUNDS,
  MEMBER_SWATCHES,
  PRESET_EXCUSES,
  canCreateVoteRequest,
  clampDailyLimitSeconds,
  clampPassSeconds,
  computeEarlyStopRefund,
  computeGroupWeeklyCapSeconds,
  evaluateSafetyFloorState,
  evaluateVoteStatus,
  getActiveFocusWindowEnd,
  getLocalDateString,
  getMondayWeekStartDate,
  getRequiredApprovals,
  isInFocusHours,
  isTighteningGroupChange,
  isTighteningPersonalLimit,
  selectBlockScreenItem,
  subscribeToGroupRealtime,
  subscribeToUserRealtime,
  type BlockScreenItem,
  type ChatEvent,
  type FocusHourWindow,
  type GrainGroup,
  type GrainPass,
  type GrainUser,
  type PresetExcuseId,
  type SafetyFloorState,
  type SessionOrb,
  type ToneMode,
  type UnlockExcuseType,
  type UserNote,
  type UserPrivateSettings,
  type VoteDecision,
  type VoteRequest,
  type VoteResponse,
} from '@grain/shared';
import { getSupabaseClient, signInWithGoogle, signOutGrain } from './auth';
import { registerPushToken, setupPushListeners } from './push';
import { shieldBridge } from './shieldBridge';

export interface GroupMemberProfile {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  orbColor: string;
  dailyLimitSeconds: number;
  personalRemainingSeconds: number;
  personalStreak: number;
  joinedAt: string;
  hasActivePass: boolean;
}

export interface GrainAppState {
  mode: 'demo' | 'live';
  isAuthenticated: boolean;
  onboardingCompleted: boolean;
  isReplayingOnboarding: boolean;
  user: GrainUser;
  privateSettings: UserPrivateSettings;
  notes: UserNote[];
  group: GrainGroup | null;
  members: GroupMemberProfile[];
  activePass: GrainPass | null;
  orbs: SessionOrb[];
  chatEvents: ChatEvent[];
  voteRequests: VoteRequest[];
  voteResponses: VoteResponse[];
  floorExpiresAtMs: number | null;
  previewBlockScreen: BlockScreenItem;
}

export function createDemoInitialState(now: Date = new Date()): GrainAppState {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  const today = getLocalDateString(now, tz);
  const weekStart = getMondayWeekStartDate(now, tz);

  const youId = '00000000-0000-4000-8000-000000000001';
  const mayaId = '00000000-0000-4000-8000-000000000002';
  const leoId = '00000000-0000-4000-8000-000000000003';
  const samId = '00000000-0000-4000-8000-000000000004';
  const groupId = '10000000-0000-4000-8000-000000000001';

  const user: GrainUser = {
    id: youId,
    display_name: 'You',
    orb_color: MEMBER_SWATCHES[1]!.hex, // Electric Tangerine
    avatar_url: 'preset:alex',
    timezone: tz,
    daily_limit_seconds: 5400, // 1h 30m
    starting_daily_limit_seconds: 5400,
    personal_remaining_seconds: 4680, // 1h 18m left today
    personal_reset_date: today,
    floor_used_date: null,
    floor_remaining_seconds: GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS,
    tone_mode: 'roast',
    personal_streak: 9,
    pending_daily_limit_seconds: null,
    pending_daily_limit_effective_monday: null,
    created_at: new Date(now.getTime() - 14 * 86_400_000).toISOString(),
  };

  const privateSettings: UserPrivateSettings = {
    user_id: youId,
    blocked_domains: ['instagram.com', 'tiktok.com', 'youtube.com', 'x.com'],
    blocked_ios_tokens: null,
    blocked_android_packages: [
      'com.instagram.android',
      'com.zhiliaoapp.musically',
      'com.google.android.youtube',
    ],
    unlocked_swap_credits: 0,
    updated_at: now.toISOString(),
  };

  const notes: UserNote[] = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      recipient_id: youId,
      sender_id: mayaId,
      sender_name: 'Maya',
      is_anonymous: false,
      body: 'Close the feed and go finish your lab report.',
      created_at: new Date(now.getTime() - 6 * 3600_000).toISOString(),
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      recipient_id: youId,
      sender_id: youId,
      sender_name: 'You',
      is_anonymous: false,
      body: 'Nothing good happens in Reels after midnight.',
      created_at: new Date(now.getTime() - 24 * 3600_000).toISOString(),
    },
  ];

  const members: GroupMemberProfile[] = [
    {
      userId: youId,
      displayName: 'You',
      avatarUrl: null,
      orbColor: MEMBER_SWATCHES[1]!.hex,
      dailyLimitSeconds: 5400,
      personalRemainingSeconds: 4680,
      personalStreak: 9,
      joinedAt: new Date(now.getTime() - 21 * 86_400_000).toISOString(),
      hasActivePass: false,
    },
    {
      userId: mayaId,
      displayName: 'Maya',
      avatarUrl: null,
      orbColor: MEMBER_SWATCHES[0]!.hex, // Acid Sky
      dailyLimitSeconds: 5400,
      personalRemainingSeconds: 3720,
      personalStreak: 12,
      joinedAt: new Date(now.getTime() - 21 * 86_400_000).toISOString(),
      hasActivePass: false,
    },
    {
      userId: leoId,
      displayName: 'Leo',
      avatarUrl: null,
      orbColor: MEMBER_SWATCHES[3]!.hex, // Marigold
      dailyLimitSeconds: 7200,
      personalRemainingSeconds: 5100,
      personalStreak: 6,
      joinedAt: new Date(now.getTime() - 20 * 86_400_000).toISOString(),
      hasActivePass: false,
    },
    {
      userId: samId,
      displayName: 'Sam',
      avatarUrl: null,
      orbColor: MEMBER_SWATCHES[5]!.hex, // Emerald
      dailyLimitSeconds: 3600,
      personalRemainingSeconds: 2700,
      personalStreak: 15,
      joinedAt: new Date(now.getTime() - 18 * 86_400_000).toISOString(),
      hasActivePass: false,
    },
  ];

  const weeklyCap = computeGroupWeeklyCapSeconds(
    members.map((m) => m.dailyLimitSeconds),
    70
  );

  const group: GrainGroup = {
    id: groupId,
    invite_code: 'GRAIN-8K4P',
    timezone: tz,
    group_cap_percent: 70,
    weekly_ratchet_percent: 10,
    group_focus_hours: [
      {
        id: 'focus-weekday-deep',
        label: 'Deep Work',
        weekdays: [1, 2, 3, 4, 5],
        startMinutes: 9 * 60,
        endMinutes: 12 * 60,
      },
    ],
    group_weekly_cap_seconds: weeklyCap,
    group_remaining_seconds: Math.max(0, weeklyCap - 4860),
    week_start_date: weekStart,
    group_streak: 3,
    solo_since_at: null,
    created_at: new Date(now.getTime() - 21 * 86_400_000).toISOString(),
  };

  const orbs: SessionOrb[] = [
    {
      id: '30000000-0000-4000-8000-000000000001',
      pass_id: '40000000-0000-4000-8000-000000000001',
      user_id: mayaId,
      group_id: groupId,
      orb_color: MEMBER_SWATCHES[0]!.hex,
      duration_seconds: 720, // 12m
      created_at: new Date(now.getTime() - 5 * 3600_000).toISOString(),
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      pass_id: '40000000-0000-4000-8000-000000000002',
      user_id: youId,
      group_id: groupId,
      orb_color: MEMBER_SWATCHES[1]!.hex,
      duration_seconds: 720, // 12m
      created_at: new Date(now.getTime() - 3 * 3600_000).toISOString(),
    },
    {
      id: '30000000-0000-4000-8000-000000000003',
      pass_id: '40000000-0000-4000-8000-000000000003',
      user_id: leoId,
      group_id: groupId,
      orb_color: MEMBER_SWATCHES[3]!.hex,
      duration_seconds: 1080, // 18m
      created_at: new Date(now.getTime() - 2 * 3600_000).toISOString(),
    },
    {
      id: '30000000-0000-4000-8000-000000000004',
      pass_id: '40000000-0000-4000-8000-000000000004',
      user_id: samId,
      group_id: groupId,
      orb_color: MEMBER_SWATCHES[5]!.hex,
      duration_seconds: 420, // 7m
      created_at: new Date(now.getTime() - 90 * 60_000).toISOString(),
    },
  ];

  const sampleVoteId = '50000000-0000-4000-8000-000000000001';
  const voteRequests: VoteRequest[] = [
    {
      id: sampleVoteId,
      group_id: groupId,
      requester_id: leoId,
      tier: 2,
      action_type: 'app_swap',
      payload: { prompt: CHAT_MICROCOPY.appSwapPrompt('Leo') },
      status: 'pending',
      required_approvals: 1,
      expires_at: null,
      created_at: new Date(now.getTime() - 25 * 60_000).toISOString(),
    },
  ];

  const voteResponses: VoteResponse[] = [
    {
      request_id: sampleVoteId,
      voter_id: leoId,
      decision: 'approve',
      created_at: new Date(now.getTime() - 25 * 60_000).toISOString(),
    },
  ];

  const chatEvents: ChatEvent[] = [
    {
      id: '60000000-0000-4000-8000-000000000001',
      group_id: groupId,
      user_id: null,
      event_type: 'system_notice',
      payload: { text: CHAT_MICROCOPY.memberJoined('Sam') },
      created_at: new Date(now.getTime() - 18 * 86_400_000).toISOString(),
    },
    {
      id: '60000000-0000-4000-8000-000000000002',
      group_id: groupId,
      user_id: mayaId,
      event_type: 'unlock_log',
      payload: { text: CHAT_MICROCOPY.unlockLog('Maya', 12, 'Catch-up (Stories, Posts, etc.)') },
      created_at: new Date(now.getTime() - 5 * 3600_000).toISOString(),
    },
    {
      id: '60000000-0000-4000-8000-000000000003',
      group_id: groupId,
      user_id: mayaId,
      event_type: 'message',
      payload: { text: 'Hold strong today team, weekly tank is still looking healthy 💪' },
      created_at: new Date(now.getTime() - 4 * 3600_000).toISOString(),
    },
    {
      id: '60000000-0000-4000-8000-000000000004',
      group_id: groupId,
      user_id: leoId,
      event_type: 'vote_card',
      payload: {
        requestId: sampleVoteId,
        categoryTag: 'APP SWAP',
        prompt: CHAT_MICROCOPY.appSwapPrompt('Leo'),
      },
      created_at: new Date(now.getTime() - 25 * 60_000).toISOString(),
    },
  ];

  return {
    mode: 'demo',
    isAuthenticated: true,
    onboardingCompleted: true,
    isReplayingOnboarding: false,
    user,
    privateSettings,
    notes,
    group,
    members,
    activePass: null,
    orbs,
    chatEvents,
    voteRequests,
    voteResponses,
    floorExpiresAtMs: null,
    previewBlockScreen: selectBlockScreenItem(user.tone_mode, notes),
  };
}

function makeUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)]!;
  }
  return `GRAIN-${suffix}`;
}

function getExcuseLabel(excuseType: UnlockExcuseType, excuseText?: string | null): string {
  if (excuseText && excuseText.trim().length > 0) return excuseText.trim();
  const match = PRESET_EXCUSES.find((p) => p.id === excuseType);
  return match?.label ?? 'Custom Reason';
}

/**
 * Pure state transitions reused by Demo Preview Mode and unit tests.
 */
export const grainReducers = {
  startPass(
    state: GrainAppState,
    plannedSeconds: number,
    excuseType: PresetExcuseId | 'focus_custom',
    excuseText: string | null = null,
    now: Date = new Date()
  ): { nextState: GrainAppState; error?: string } {
    if (state.activePass) {
      return { nextState: state, error: 'You already have an active pass running.' };
    }
    if (
      state.group &&
      isInFocusHours(now, state.group.timezone, state.group.group_focus_hours) &&
      excuseType !== 'focus_custom'
    ) {
      return { nextState: state, error: 'Focus Hours are active. Submit a Focus Request instead.' };
    }

    const clamped = clampPassSeconds(
      plannedSeconds,
      state.user.personal_remaining_seconds,
      state.group ? state.group.group_remaining_seconds : null
    );
    if (clamped === null) {
      return { nextState: state, error: 'Not enough sand remaining.' };
    }

    const passId = makeUuid();
    const startedAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + clamped * 1000).toISOString();
    const nextPass: GrainPass = {
      id: passId,
      user_id: state.user.id,
      group_id: state.group?.id ?? null,
      excuse_type: excuseType,
      excuse_text: excuseText?.trim() ? excuseText.trim().slice(0, GRAIN_BOUNDS.MAX_EXCUSE_CHARS) : null,
      planned_seconds: clamped,
      actual_seconds: null,
      status: 'active',
      started_at: startedAt,
      expires_at: expiresAt,
      ended_at: null,
    };

    const nextPersonalRemaining = Math.max(0, state.user.personal_remaining_seconds - clamped);
    const nextGroup = state.group
      ? {
          ...state.group,
          group_remaining_seconds: Math.max(0, state.group.group_remaining_seconds - clamped),
        }
      : null;

    const nextMembers = state.members.map((m) =>
      m.userId === state.user.id
        ? { ...m, personalRemainingSeconds: nextPersonalRemaining, hasActivePass: true }
        : m
    );

    const mins = Math.max(1, Math.round(clamped / 60));
    const excuseLabel = getExcuseLabel(excuseType, excuseText);
    const nextChat = state.group
      ? [
          ...state.chatEvents,
          {
            id: makeUuid(),
            group_id: state.group.id,
            user_id: state.user.id,
            event_type: 'unlock_log' as const,
            payload: { text: CHAT_MICROCOPY.unlockLog(state.user.display_name, mins, excuseLabel) },
            created_at: startedAt,
          },
        ]
      : state.chatEvents;

    return {
      nextState: {
        ...state,
        user: { ...state.user, personal_remaining_seconds: nextPersonalRemaining },
        group: nextGroup,
        members: nextMembers,
        activePass: nextPass,
        chatEvents: nextChat,
      },
    };
  },

  finalizeOrStopPass(
    state: GrainAppState,
    stoppedEarly: boolean,
    now: Date = new Date()
  ): GrainAppState {
    const pass = state.activePass;
    if (!pass) return state;

    const endedIso = now.toISOString();
    const { actualSeconds, refundSeconds } = stoppedEarly
      ? computeEarlyStopRefund(pass.planned_seconds, pass.started_at, endedIso)
      : { actualSeconds: pass.planned_seconds, refundSeconds: 0 };

    const nextPersonalRemaining = Math.min(
      state.user.daily_limit_seconds,
      state.user.personal_remaining_seconds + refundSeconds
    );
    const nextGroup = state.group
      ? {
          ...state.group,
          group_remaining_seconds: Math.min(
            state.group.group_weekly_cap_seconds,
            state.group.group_remaining_seconds + refundSeconds
          ),
        }
      : null;

    const orb: SessionOrb = {
      id: makeUuid(),
      pass_id: pass.id,
      user_id: state.user.id,
      group_id: state.group?.id ?? null,
      orb_color: state.user.orb_color,
      duration_seconds: Math.max(1, actualSeconds),
      created_at: endedIso,
    };

    const nextMembers = state.members.map((m) =>
      m.userId === state.user.id
        ? { ...m, personalRemainingSeconds: nextPersonalRemaining, hasActivePass: false }
        : m
    );

    return {
      ...state,
      user: { ...state.user, personal_remaining_seconds: nextPersonalRemaining },
      group: nextGroup,
      members: nextMembers,
      activePass: null,
      orbs: [...state.orbs, orb],
    };
  },

  triggerSafetyFloor(
    state: GrainAppState,
    now: Date = new Date(),
    explicitExpiresAtMs?: number
  ): { nextState: GrainAppState; error?: string } {
    const today = getLocalDateString(now, state.user.timezone);
    const floorState = evaluateSafetyFloorState({
      floorUsedDate: state.user.floor_used_date,
      floorRemainingSeconds: state.user.floor_remaining_seconds ?? GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS,
      floorExpiresAt: state.floorExpiresAtMs ? new Date(state.floorExpiresAtMs).toISOString() : null,
      localToday: today,
      nowMs: now.getTime(),
    });
    if (floorState.status === 'exhausted' && !explicitExpiresAtMs) {
      return { nextState: state, error: '5-Minute Safety Floor already used today.' };
    }
    const grantSec =
      floorState.status === 'active'
        ? floorState.remainingSeconds
        : Math.max(1, floorState.remainingSeconds);
    const expiresAtMs = explicitExpiresAtMs ?? now.getTime() + grantSec * 1000;
    return {
      nextState: {
        ...state,
        user: {
          ...state.user,
          floor_used_date: today,
          floor_remaining_seconds: 0,
        },
        floorExpiresAtMs: expiresAtMs,
      },
    };
  },

  stopSafetyFloorEarly(
    state: GrainAppState,
    now: Date = new Date()
  ): { nextState: GrainAppState; remainingSeconds: number; error?: string } {
    const today = getLocalDateString(now, state.user.timezone);
    if (!state.floorExpiresAtMs || state.floorExpiresAtMs <= now.getTime()) {
      return { nextState: state, remainingSeconds: 0, error: 'No active Safety Floor.' };
    }
    const remaining = Math.max(
      0,
      Math.min(
        GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS,
        Math.floor((state.floorExpiresAtMs - now.getTime()) / 1000)
      )
    );
    return {
      remainingSeconds: remaining,
      nextState: {
        ...state,
        user: {
          ...state.user,
          floor_used_date: today,
          floor_remaining_seconds: remaining,
        },
        floorExpiresAtMs: null,
      },
    };
  },

  addNote(
    state: GrainAppState,
    recipientId: string,
    body: string,
    isAnonymous: boolean,
    now: Date = new Date()
  ): { nextState: GrainAppState; error?: string } {
    const trimmed = body.trim();
    if (!trimmed || trimmed.length > GRAIN_BOUNDS.MAX_NOTE_CHARS) {
      return { nextState: state, error: 'Note must be 1–120 characters.' };
    }

    if (recipientId === state.user.id) {
      if (state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES) {
        return { nextState: state, error: CHAT_MICROCOPY.noteCapFull(state.user.display_name) };
      }
      const nextNote: UserNote = {
        id: makeUuid(),
        recipient_id: recipientId,
        sender_id: state.user.id,
        sender_name: state.user.display_name,
        is_anonymous: false,
        body: trimmed,
        created_at: now.toISOString(),
      };
      return { nextState: { ...state, notes: [nextNote, ...state.notes] } };
    }

    const recipient = state.members.find((m) => m.userId === recipientId);
    if (!recipient) {
      return { nextState: state, error: 'Recipient not found.' };
    }
    return { nextState: state };
  },

  castVote(
    state: GrainAppState,
    requestId: string,
    decision: VoteDecision,
    now: Date = new Date()
  ): GrainAppState {
    if (!state.group) return state;
    const req = state.voteRequests.find((v) => v.id === requestId);
    if (!req || req.status !== 'pending') return state;

    const existingFiltered = state.voteResponses.filter(
      (r) => !(r.request_id === requestId && r.voter_id === state.user.id)
    );
    const nextResponses: VoteResponse[] = [
      ...existingFiltered,
      {
        request_id: requestId,
        voter_id: state.user.id,
        decision,
        created_at: now.toISOString(),
      },
    ];

    const evalResult = evaluateVoteStatus(
      req,
      nextResponses.filter((r) => r.request_id === requestId),
      state.members.length,
      now.toISOString()
    );

    const nextRequests = state.voteRequests.map((v) =>
      v.id === requestId ? { ...v, status: evalResult.status } : v
    );

    let nextState: GrainAppState = {
      ...state,
      voteRequests: nextRequests,
      voteResponses: nextResponses,
    };

    if (evalResult.status === 'approved' && req.status === 'pending') {
      if (req.action_type === 'app_swap' && req.requester_id === state.user.id) {
        nextState = {
          ...nextState,
          privateSettings: {
            ...nextState.privateSettings,
            unlocked_swap_credits: nextState.privateSettings.unlocked_swap_credits + 1,
          },
        };
      } else if (req.action_type === 'raise_personal_cap') {
        const nextLimit = Number(req.payload.nextDailyLimitSeconds ?? state.user.daily_limit_seconds);
        if (req.requester_id === state.user.id) {
          nextState = {
            ...nextState,
            user: { ...nextState.user, daily_limit_seconds: clampDailyLimitSeconds(nextLimit) },
          };
        }
      } else if (req.action_type === 'group_loosen' && nextState.group) {
        const nextPct = Number(req.payload.groupCapPercent ?? nextState.group.group_cap_percent);
        const nextRatchet = Number(
          req.payload.weeklyRatchetPercent ?? nextState.group.weekly_ratchet_percent
        );
        const nextFocus = Array.isArray(req.payload.focusHours)
          ? (req.payload.focusHours as FocusHourWindow[])
          : nextState.group.group_focus_hours;
        const newCap = computeGroupWeeklyCapSeconds(
          nextState.members.map((m) => m.dailyLimitSeconds),
          nextPct
        );
        nextState = {
          ...nextState,
          group: {
            ...nextState.group,
            group_cap_percent: nextPct,
            weekly_ratchet_percent: nextRatchet,
            group_focus_hours: nextFocus,
            group_weekly_cap_seconds: newCap,
          },
        };
      } else if (req.action_type === 'leave_group' && req.requester_id === state.user.id) {
        nextState = {
          ...nextState,
          group: null,
          members: nextState.members.filter((m) => m.userId === state.user.id),
          chatEvents: [],
          voteRequests: [],
          voteResponses: [],
        };
      }
    }

    return nextState;
  },
};

export interface GrainContextValue {
  state: GrainAppState;
  nowMs: number;
  inFocusHours: boolean;
  activeFocusEnd: Date | null;
  floorUsedToday: boolean;
  floorState: SafetyFloorState;
  isFloorActive: boolean;
  remainingFloorSeconds: number;
  remainingPassSeconds: number;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (input: {
    displayName: string;
    orbColor: string;
    avatarUrl?: string | null;
    dailyLimitSeconds: number;
    toneMode: ToneMode;
    blockedAndroidPackages: string[];
    blockedDomains: string[];
  }) => Promise<void>;
  finishOnboardingReplay: () => void;
  updateProfile: (patch: {
    displayName?: string;
    orbColor?: string;
    avatarUrl?: string | null;
    toneMode?: ToneMode;
  }) => Promise<void>;
  startPass: (
    plannedSeconds: number,
    excuseType: PresetExcuseId,
    excuseText?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  requestFocusUnlock: (
    plannedSeconds: number,
    excuseType: PresetExcuseId | 'focus_custom',
    excuseText?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  stopPassEarly: () => Promise<void>;
  triggerSafetyFloor: () => Promise<{ ok: boolean; error?: string }>;
  stopSafetyFloorEarly: () => Promise<{ ok: boolean; remainingSeconds: number; error?: string }>;
  sendChatMessage: (text: string) => Promise<void>;
  castVote: (requestId: string, decision: VoteDecision) => Promise<void>;
  requestDailyLimitChange: (nextDailySeconds: number) => Promise<{ ok: boolean; message: string }>;
  addBlockedItems: (packages: string[], domains: string[]) => Promise<void>;
  requestAppSwapVote: () => Promise<{ ok: boolean; message: string }>;
  consumeAppSwapRemoval: (nextPackages: string[], nextDomains: string[]) => Promise<{ ok: boolean; message: string }>;
  addNote: (recipientId: string, body: string, isAnonymous: boolean) => Promise<{ ok: boolean; error?: string }>;
  deleteNote: (noteId: string) => Promise<void>;
  createGroup: (config: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: FocusHourWindow[];
  }) => Promise<void>;
  joinGroup: (inviteCode: string) => Promise<{ ok: boolean; error?: string }>;
  updateGroupRules: (next: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: FocusHourWindow[];
  }) => Promise<{ ok: boolean; message: string }>;
  requestLeaveGroup: () => Promise<{ ok: boolean; message: string }>;
  rerollBlockScreen: () => void;
  resetOnboardingForPreview: () => void;
}

const GrainContext = createContext<GrainContextValue | null>(null);

export function GrainProvider({
  children,
  onNavigateTab,
}: {
  children: React.ReactNode;
  onNavigateTab?: (tab: 'personal' | 'group' | 'chat' | 'stats') => void;
}) {
  const [state, setState] = useState<GrainAppState>(() => createDemoInitialState());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const stateRef = useRef(state);
  stateRef.current = state;

  const hydrateFromSupabase = useCallback(async (userId: string) => {
    const client = getSupabaseClient();
    if (!client) return;

    await client.rpc('ensure_rollovers', { p_user_id: userId });

    const [userRes, privRes, notesRes, memberRes] = await Promise.all([
      client.from('users').select('*').eq('id', userId).maybeSingle(),
      client.from('user_private_settings').select('*').eq('user_id', userId).maybeSingle(),
      client.from('user_notes').select('*').eq('recipient_id', userId).order('created_at', { ascending: false }),
      client.from('group_members').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    const userRow = userRes.data as (GrainUser & { onboarding_completed?: boolean }) | null;
    if (!userRow) return;

    let groupRow: GrainGroup | null = null;
    let members: GroupMemberProfile[] = [];
    let orbs: SessionOrb[] = [];
    let chatEvents: ChatEvent[] = [];
    let voteRequests: VoteRequest[] = [];
    let voteResponses: VoteResponse[] = [];
    let activePass: GrainPass | null = null;

    const groupId = (memberRes.data as { group_id?: string } | null)?.group_id ?? null;

    const activePassRes = await client
      .from('passes')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();
    activePass = (activePassRes.data as GrainPass | null) ?? null;

    if (groupId) {
      const [gRes, gmRes, orbRes, chatRes, vrRes] = await Promise.all([
        client.from('groups').select('*').eq('id', groupId).maybeSingle(),
        client.from('group_members').select('user_id, orb_color, joined_at').eq('group_id', groupId),
        client.from('session_orbs').select('*').eq('group_id', groupId).order('created_at', { ascending: true }),
        client.from('chat_events').select('*').eq('group_id', groupId).order('created_at', { ascending: true }),
        client.from('vote_requests').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
      ]);
      groupRow = (gRes.data as GrainGroup | null) ?? null;
      orbs = (orbRes.data as SessionOrb[]) ?? [];
      chatEvents = (chatRes.data as ChatEvent[]) ?? [];
      voteRequests = (vrRes.data as VoteRequest[]) ?? [];

      const memberIds = ((gmRes.data as Array<{ user_id: string; orb_color: string; joined_at: string }>) ?? []).map(
        (m) => m.user_id
      );
      if (memberIds.length > 0) {
        const [usersRes, activePassesRes] = await Promise.all([
          client.from('users').select('*').in('id', memberIds),
          client.from('passes').select('user_id').in('user_id', memberIds).eq('status', 'active'),
        ]);
        const activeUserSet = new Set(
          ((activePassesRes.data as Array<{ user_id: string }>) ?? []).map((p) => p.user_id)
        );
        const userMap = new Map<string, GrainUser>();
        for (const u of (usersRes.data as GrainUser[]) ?? []) {
          userMap.set(u.id, u);
        }
        members = ((gmRes.data as Array<{ user_id: string; orb_color: string; joined_at: string }>) ?? []).map(
          (gm) => {
            const u = userMap.get(gm.user_id);
            return {
              userId: gm.user_id,
              displayName: u?.display_name ?? 'Member',
              avatarUrl: u?.avatar_url ?? null,
              orbColor: gm.orb_color,
              dailyLimitSeconds: u?.daily_limit_seconds ?? 3600,
              personalRemainingSeconds: u?.personal_remaining_seconds ?? 0,
              personalStreak: u?.personal_streak ?? 0,
              joinedAt: gm.joined_at,
              hasActivePass: activeUserSet.has(gm.user_id),
            };
          }
        );
      }

      if (voteRequests.length > 0) {
        const respRes = await client
          .from('vote_responses')
          .select('*')
          .in(
            'request_id',
            voteRequests.map((v) => v.id)
          );
        voteResponses = (respRes.data as VoteResponse[]) ?? [];
      }
    } else {
      const soloOrbRes = await client
        .from('session_orbs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      orbs = (soloOrbRes.data as SessionOrb[]) ?? [];
      members = [
        {
          userId: userRow.id,
          displayName: userRow.display_name,
          avatarUrl: userRow.avatar_url,
          orbColor: userRow.orb_color,
          dailyLimitSeconds: userRow.daily_limit_seconds,
          personalRemainingSeconds: userRow.personal_remaining_seconds,
          personalStreak: userRow.personal_streak,
          joinedAt: userRow.created_at,
          hasActivePass: Boolean(activePass),
        },
      ];
    }

    const loadedNotes = (notesRes.data as UserNote[]) ?? [];

    setState((prev) => ({
      ...prev,
      mode: 'live',
      isAuthenticated: true,
      onboardingCompleted: Boolean(userRow.onboarding_completed ?? true),
      isReplayingOnboarding: false,
      user: userRow,
      privateSettings: (privRes.data as UserPrivateSettings | null) ?? prev.privateSettings,
      notes: loadedNotes,
      group: groupRow,
      members,
      activePass,
      orbs,
      chatEvents,
      voteRequests,
      voteResponses,
      previewBlockScreen: selectBlockScreenItem(userRow.tone_mode, loadedNotes),
    }));
  }, []);

  // Boot check for existing live session
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    void client.auth.getSession().then(({ data }) => {
      if (data.session?.user?.id) {
        void hydrateFromSupabase(data.session.user.id);
      } else {
        setState((prev) => ({
          ...prev,
          mode: 'live',
          isAuthenticated: false,
          onboardingCompleted: false,
          isReplayingOnboarding: false,
        }));
      }
    });
  }, [hydrateFromSupabase]);

  // Realtime subscriptions in live mode
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || state.mode !== 'live' || !state.isAuthenticated) return;

    const refresh = () => {
      void hydrateFromSupabase(state.user.id);
    };

    const unsubUser = subscribeToUserRealtime(client, state.user.id, {
      onUserChange: refresh,
      onPrivateSettingsChange: refresh,
      onPassesChange: refresh,
    });

    const unsubGroup = state.group
      ? subscribeToGroupRealtime(client, state.group.id, {
          onGroupChange: refresh,
          onMembersChange: refresh,
          onChatChange: refresh,
          onVotesChange: refresh,
          onOrbsChange: refresh,
        })
      : () => {};

    return () => {
      unsubUser();
      unsubGroup();
    };
  }, [hydrateFromSupabase, state.group?.id, state.isAuthenticated, state.mode, state.user.id]);

  // Push listeners in live mode
  useEffect(() => {
    if (!state.isAuthenticated) return;
    if (state.mode === 'live') {
      void registerPushToken(state.user.id);
    }
    return setupPushListeners(state.user.id, (tab) => {
      onNavigateTab?.(tab);
    });
  }, [onNavigateTab, state.isAuthenticated, state.mode, state.user.id]);

  // Native Android shield event listeners
  useEffect(() => {
    return shieldBridge.subscribeToEvents({
      onSafetyFloorRequested: (expiresAtMs) => {
        if (stateRef.current.mode === 'live') {
          const client = getSupabaseClient();
          if (client) {
            void client.rpc('use_safety_floor').then(() => {
              void hydrateFromSupabase(stateRef.current.user.id);
            });
          }
        }
        setState((prev) => grainReducers.triggerSafetyFloor(prev, new Date(), expiresAtMs).nextState);
      },
      onOpenGrainRequested: (route) => {
        if (route.includes('chat')) onNavigateTab?.('chat');
        else if (route.includes('personal')) onNavigateTab?.('personal');
        else onNavigateTab?.('group');
      },
    });
  }, [hydrateFromSupabase, onNavigateTab]);

  // 1-second active pass & safety floor countdown ticker
  useEffect(() => {
    const hasTimer = Boolean(state.activePass) || Boolean(state.floorExpiresAtMs);
    if (!hasTimer) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      setState((prev) => {
        let next = prev;
        if (prev.activePass && now >= Date.parse(prev.activePass.expires_at)) {
          if (prev.mode === 'live') {
            const client = getSupabaseClient();
            if (client) {
              void client.rpc('finalize_expired_passes').then(() => {
                void hydrateFromSupabase(prev.user.id);
              });
            }
          }
          next = grainReducers.finalizeOrStopPass(next, false, new Date(now));
        }
        if (prev.floorExpiresAtMs && now >= prev.floorExpiresAtMs) {
          next = { ...next, floorExpiresAtMs: null };
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [hydrateFromSupabase, state.activePass, state.floorExpiresAtMs]);

  // Sync shield state down to Kotlin GrainShieldModule whenever state changes
  const todayLocal = useMemo(
    () => getLocalDateString(new Date(nowMs), state.user.timezone),
    [nowMs, state.user.timezone]
  );
  const floorUsedToday = state.user.floor_used_date === todayLocal;

  useEffect(() => {
    const passExpiresMs = state.activePass ? Date.parse(state.activePass.expires_at) : null;
    void shieldBridge.syncShieldState({
      blockedPackages: state.privateSettings.blocked_android_packages,
      passExpiresAtMs: passExpiresMs && Number.isFinite(passExpiresMs) ? passExpiresMs : null,
      floorExpiresAtMs: state.floorExpiresAtMs,
      blockScreen: {
        ...state.previewBlockScreen,
        isInGroup: Boolean(state.group),
        floorUsedToday,
      },
    });
  }, [
    floorUsedToday,
    state.activePass,
    state.floorExpiresAtMs,
    state.group,
    state.previewBlockScreen,
    state.privateSettings.blocked_android_packages,
  ]);

  const inFocusHours = useMemo(() => {
    if (!state.group) return false;
    return isInFocusHours(new Date(nowMs), state.group.timezone, state.group.group_focus_hours);
  }, [nowMs, state.group]);

  const activeFocusEnd = useMemo(() => {
    if (!state.group) return null;
    return getActiveFocusWindowEnd(
      new Date(nowMs),
      state.group.timezone,
      state.group.group_focus_hours
    );
  }, [nowMs, state.group]);

  const floorState = useMemo(
    () =>
      evaluateSafetyFloorState({
        floorUsedDate: state.user.floor_used_date,
        floorRemainingSeconds: state.user.floor_remaining_seconds ?? GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS,
        floorExpiresAt: state.floorExpiresAtMs ? new Date(state.floorExpiresAtMs).toISOString() : null,
        localToday: todayLocal,
        nowMs,
      }),
    [nowMs, state.floorExpiresAtMs, state.user.floor_remaining_seconds, state.user.floor_used_date, todayLocal]
  );

  const isFloorActive = floorState.status === 'active';
  const remainingFloorSeconds = floorState.status === 'active' ? floorState.remainingSeconds : 0;
  const remainingPassSeconds = state.activePass
    ? Math.max(0, Math.ceil((Date.parse(state.activePass.expires_at) - nowMs) / 1000))
    : 0;

  const signIn = useCallback(async () => {
    const res = await signInWithGoogle();
    if (res.mode === 'live') {
      await hydrateFromSupabase(res.userId);
    } else {
      setState((prev) => ({
        ...prev,
        mode: 'demo',
        isAuthenticated: true,
      }));
    }
  }, [hydrateFromSupabase]);

  const signOut = useCallback(async () => {
    await signOutGrain();
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
      onboardingCompleted: false,
    }));
  }, []);

  const finishOnboardingReplay = useCallback(() => {
    setState((prev) => ({
      ...prev,
      onboardingCompleted: true,
      isReplayingOnboarding: false,
    }));
  }, []);

  const completeOnboarding = useCallback(
    async (input: {
      displayName: string;
      orbColor: string;
      avatarUrl?: string | null;
      dailyLimitSeconds: number;
      toneMode: ToneMode;
      blockedAndroidPackages: string[];
      blockedDomains: string[];
    }) => {
      if (stateRef.current.isReplayingOnboarding) {
        finishOnboardingReplay();
        return;
      }

      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
      const clampedLimit = clampDailyLimitSeconds(input.dailyLimitSeconds);
      const chosenAvatar = input.avatarUrl ?? stateRef.current.user.avatar_url ?? 'preset:alex';

      if (stateRef.current.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('complete_onboarding', {
            p_display_name: input.displayName.trim(),
            p_orb_color: input.orbColor,
            p_avatar_url: chosenAvatar,
            p_timezone: tz,
            p_daily_limit_seconds: clampedLimit,
            p_tone_mode: input.toneMode,
            p_blocked_android_packages: input.blockedAndroidPackages,
            p_blocked_domains: input.blockedDomains,
          });
          await hydrateFromSupabase(stateRef.current.user.id);
          return;
        }
      }

      setState((prev) => {
        const nextUser: GrainUser = {
          ...prev.user,
          display_name: input.displayName.trim() || 'You',
          orb_color: input.orbColor,
          avatar_url: chosenAvatar,
          timezone: tz,
          daily_limit_seconds: clampedLimit,
          starting_daily_limit_seconds: clampedLimit,
          personal_remaining_seconds: clampedLimit,
          tone_mode: input.toneMode,
        };
        return {
          ...prev,
          onboardingCompleted: true,
          isReplayingOnboarding: false,
          user: nextUser,
          privateSettings: {
            ...prev.privateSettings,
            blocked_android_packages: input.blockedAndroidPackages,
            blocked_domains: input.blockedDomains,
          },
          members: prev.members.map((m) =>
            m.userId === prev.user.id
              ? {
                  ...m,
                  displayName: nextUser.display_name,
                  orbColor: nextUser.orb_color,
                  avatarUrl: nextUser.avatar_url,
                  dailyLimitSeconds: clampedLimit,
                  personalRemainingSeconds: clampedLimit,
                }
              : m
          ),
          orbs: prev.orbs.map((o) =>
            o.user_id === prev.user.id ? { ...o, orb_color: nextUser.orb_color } : o
          ),
          previewBlockScreen: selectBlockScreenItem(input.toneMode, prev.notes),
        };
      });
    },
    [finishOnboardingReplay, hydrateFromSupabase]
  );

  const updateProfile = useCallback(
    async (patch: {
      displayName?: string;
      orbColor?: string;
      avatarUrl?: string | null;
      toneMode?: ToneMode;
    }) => {
      if (stateRef.current.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const updatePayload: Record<string, unknown> = {};
          if (patch.displayName !== undefined) updatePayload.display_name = patch.displayName.trim();
          if (patch.orbColor !== undefined) updatePayload.orb_color = patch.orbColor;
          if (patch.avatarUrl !== undefined) updatePayload.avatar_url = patch.avatarUrl;
          if (patch.toneMode !== undefined) updatePayload.tone_mode = patch.toneMode;
          await client.from('users').update(updatePayload).eq('id', stateRef.current.user.id);
          await hydrateFromSupabase(stateRef.current.user.id);
          return;
        }
      }

      setState((prev) => {
        const nextTone = patch.toneMode ?? prev.user.tone_mode;
        const nextName = patch.displayName !== undefined ? patch.displayName.trim() : prev.user.display_name;
        const nextColor = patch.orbColor ?? prev.user.orb_color;
        const nextAvatar = patch.avatarUrl !== undefined ? patch.avatarUrl : prev.user.avatar_url;
        return {
          ...prev,
          user: {
            ...prev.user,
            display_name: nextName || prev.user.display_name,
            orb_color: nextColor,
            avatar_url: nextAvatar,
            tone_mode: nextTone,
          },
          members: prev.members.map((m) =>
            m.userId === prev.user.id
              ? { ...m, displayName: nextName || m.displayName, orbColor: nextColor, avatarUrl: nextAvatar }
              : m
          ),
          orbs: prev.orbs.map((o) =>
            o.user_id === prev.user.id ? { ...o, orb_color: nextColor } : o
          ),
          previewBlockScreen:
            patch.toneMode !== undefined
              ? selectBlockScreenItem(nextTone, prev.notes)
              : prev.previewBlockScreen,
        };
      });
    },
    [hydrateFromSupabase]
  );

  const startPass = useCallback(
    async (plannedSeconds: number, excuseType: PresetExcuseId, excuseText?: string) => {
      if (stateRef.current.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.rpc('start_pass', {
            p_planned_seconds: plannedSeconds,
            p_excuse_type: excuseType,
            p_excuse_text: excuseText?.trim() || null,
          });
          if (error) return { ok: false, error: error.message };
          await hydrateFromSupabase(stateRef.current.user.id);
          return { ok: true };
        }
      }

      let resultError: string | undefined;
      setState((prev) => {
        const res = grainReducers.startPass(prev, plannedSeconds, excuseType, excuseText ?? null);
        resultError = res.error;
        return res.nextState;
      });
      return resultError ? { ok: false, error: resultError } : { ok: true };
    },
    [hydrateFromSupabase]
  );

  const requestFocusUnlock = useCallback(
    async (
      plannedSeconds: number,
      excuseType: PresetExcuseId | 'focus_custom',
      excuseText?: string
    ) => {
      const cur = stateRef.current;
      if (!cur.group) return { ok: false, error: 'Focus Hours apply only inside a group.' };

      const excuseLabel = getExcuseLabel(excuseType, excuseText);
      const mins = Math.max(1, Math.round(plannedSeconds / 60));

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.rpc('create_vote_request', {
            p_action_type: 'focus_unlock',
            p_payload: {
              plannedSeconds,
              excuseType,
              excuseText: excuseLabel,
              prompt: `${cur.user.display_name} requests ${mins}m during Focus Hours — "${excuseLabel}"`,
            },
          });
          if (error) return { ok: false, error: error.message };
          await hydrateFromSupabase(cur.user.id);
          return { ok: true };
        }
      }

      const now = new Date();
      const focusEnd = getActiveFocusWindowEnd(now, cur.group.timezone, cur.group.group_focus_hours);
      const ttlEnd = new Date(now.getTime() + GRAIN_BOUNDS.FOCUS_REQUEST_TTL_MS);
      const expiresAt = focusEnd && focusEnd.getTime() < ttlEnd.getTime() ? focusEnd : ttlEnd;
      const reqId = makeUuid();
      const prompt = `${cur.user.display_name} requests ${mins}m during Focus Hours — "${excuseLabel}"`;

      setState((prev) => ({
        ...prev,
        voteRequests: [
          {
            id: reqId,
            group_id: cur.group!.id,
            requester_id: cur.user.id,
            tier: 2,
            action_type: 'focus_unlock',
            payload: {
              plannedSeconds,
              excuseType,
              excuseText: excuseLabel,
              prompt,
            },
            status: 'pending',
            required_approvals: 1,
            expires_at: expiresAt.toISOString(),
            created_at: now.toISOString(),
          },
          ...prev.voteRequests,
        ],
        voteResponses: [
          ...prev.voteResponses,
          {
            request_id: reqId,
            voter_id: cur.user.id,
            decision: 'approve',
            created_at: now.toISOString(),
          },
        ],
        chatEvents: [
          ...prev.chatEvents,
          {
            id: makeUuid(),
            group_id: cur.group!.id,
            user_id: cur.user.id,
            event_type: 'vote_card',
            payload: {
              requestId: reqId,
              categoryTag: 'FOCUS REQUEST',
              prompt,
            },
            created_at: now.toISOString(),
          },
        ],
      }));
      return { ok: true };
    },
    [hydrateFromSupabase]
  );

  const stopPassEarly = useCallback(async () => {
    const cur = stateRef.current;
    if (!cur.activePass) return;

    if (cur.mode === 'live') {
      const client = getSupabaseClient();
      if (client) {
        await client.rpc('stop_pass_early', { p_pass_id: cur.activePass.id });
        await hydrateFromSupabase(cur.user.id);
        return;
      }
    }
    setState((prev) => grainReducers.finalizeOrStopPass(prev, true));
  }, [hydrateFromSupabase]);

  const triggerSafetyFloor = useCallback(async () => {
    const cur = stateRef.current;
    if (cur.mode === 'live') {
      const client = getSupabaseClient();
      if (client) {
        const { data, error } = await client.rpc('use_safety_floor');
        if (error) return { ok: false, error: error.message };
        const expiresIso = (data as { expires_at?: string } | null)?.expires_at;
        const expiresMs = expiresIso ? Date.parse(expiresIso) : undefined;
        setState((prev) => grainReducers.triggerSafetyFloor(prev, new Date(), expiresMs).nextState);
        await hydrateFromSupabase(cur.user.id);
        return { ok: true };
      }
    }

    let err: string | undefined;
    setState((prev) => {
      const res = grainReducers.triggerSafetyFloor(prev);
      err = res.error;
      return res.nextState;
    });
    return err ? { ok: false, error: err } : { ok: true };
  }, [hydrateFromSupabase]);

  const stopSafetyFloorEarly = useCallback(async () => {
    const cur = stateRef.current;
    if (cur.mode === 'live') {
      const client = getSupabaseClient();
      if (client) {
        const { data, error } = await client.rpc('stop_safety_floor_early');
        if (error) return { ok: false, remainingSeconds: 0, error: error.message };
        const serverRem = (data as { remaining_seconds?: number } | null)?.remaining_seconds ?? 0;
        setState((prev) => grainReducers.stopSafetyFloorEarly(prev).nextState);
        await hydrateFromSupabase(cur.user.id);
        return { ok: true, remainingSeconds: serverRem };
      }
    }

    let rem = 0;
    let err: string | undefined;
    setState((prev) => {
      const res = grainReducers.stopSafetyFloorEarly(prev);
      rem = res.remainingSeconds;
      err = res.error;
      return res.nextState;
    });
    return err ? { ok: false, remainingSeconds: 0, error: err } : { ok: true, remainingSeconds: rem };
  }, [hydrateFromSupabase]);

  const sendChatMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      const cur = stateRef.current;
      if (!trimmed || !cur.group) return;

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.from('chat_events').insert({
            group_id: cur.group.id,
            user_id: cur.user.id,
            event_type: 'message',
            payload: { text: trimmed.slice(0, 500) },
          });
          await hydrateFromSupabase(cur.user.id);
          return;
        }
      }

      setState((prev) => ({
        ...prev,
        chatEvents: [
          ...prev.chatEvents,
          {
            id: makeUuid(),
            group_id: cur.group!.id,
            user_id: cur.user.id,
            event_type: 'message',
            payload: { text: trimmed.slice(0, 500) },
            created_at: new Date().toISOString(),
          },
        ],
      }));
    },
    [hydrateFromSupabase]
  );

  const castVote = useCallback(
    async (requestId: string, decision: VoteDecision) => {
      const cur = stateRef.current;
      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('cast_vote', { p_request_id: requestId, p_decision: decision });
          await hydrateFromSupabase(cur.user.id);
          return;
        }
      }
      setState((prev) => grainReducers.castVote(prev, requestId, decision));
    },
    [hydrateFromSupabase]
  );

  const requestDailyLimitChange = useCallback(
    async (nextDailySeconds: number) => {
      const cur = stateRef.current;
      const clamped = clampDailyLimitSeconds(nextDailySeconds);
      const isLower = isTighteningPersonalLimit(cur.user.daily_limit_seconds, clamped);

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          if (isLower) {
            await client.rpc('apply_tier1_tightening', { p_daily_limit_seconds: clamped });
            await hydrateFromSupabase(cur.user.id);
            return { ok: true, message: 'Applied immediately.' };
          }
          if (!cur.group) {
            await client.rpc('apply_tier1_tightening', { p_pending_daily_limit_seconds: clamped });
            await hydrateFromSupabase(cur.user.id);
            return { ok: true, message: 'Scheduled for next Monday 00:00.' };
          }
          await client.rpc('create_vote_request', {
            p_action_type: 'raise_personal_cap',
            p_payload: {
              nextDailyLimitSeconds: clamped,
              prompt: `${cur.user.display_name} wants to raise their daily limit to ${Math.round(clamped / 60)}m`,
            },
          });
          await hydrateFromSupabase(cur.user.id);
          return { ok: true, message: 'Submitted to Group Chat for 1 approval.' };
        }
      }

      if (isLower) {
        setState((prev) => ({
          ...prev,
          user: {
            ...prev.user,
            daily_limit_seconds: clamped,
            personal_remaining_seconds: Math.min(prev.user.personal_remaining_seconds, clamped),
          },
        }));
        return { ok: true, message: 'Daily limit lowered immediately.' };
      }

      if (!cur.group) {
        setState((prev) => ({
          ...prev,
          user: { ...prev.user, pending_daily_limit_seconds: clamped },
        }));
        return { ok: true, message: 'Solo raise applies next Monday 00:00.' };
      }

      const reqId = makeUuid();
      const prompt = `${cur.user.display_name} wants to raise their daily limit to ${Math.round(clamped / 60)}m`;
      setState((prev) => ({
        ...prev,
        voteRequests: [
          {
            id: reqId,
            group_id: cur.group!.id,
            requester_id: cur.user.id,
            tier: 2,
            action_type: 'raise_personal_cap',
            payload: { nextDailyLimitSeconds: clamped, prompt },
            status: 'pending',
            required_approvals: 1,
            expires_at: null,
            created_at: new Date().toISOString(),
          },
          ...prev.voteRequests,
        ],
        chatEvents: [
          ...prev.chatEvents,
          {
            id: makeUuid(),
            group_id: cur.group!.id,
            user_id: cur.user.id,
            event_type: 'vote_card',
            payload: { requestId: reqId, categoryTag: 'LIMIT CHANGE', prompt },
            created_at: new Date().toISOString(),
          },
        ],
      }));
      return { ok: true, message: 'Limit raise vote posted to Group Chat (requires 1 approval).' };
    },
    [hydrateFromSupabase]
  );

  const addBlockedItems = useCallback(
    async (packages: string[], domains: string[]) => {
      const cur = stateRef.current;
      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('add_blocked_items', {
            p_packages: packages,
            p_domains: domains,
          });
          await hydrateFromSupabase(cur.user.id);
          return;
        }
      }
      setState((prev) => ({
        ...prev,
        privateSettings: {
          ...prev.privateSettings,
          blocked_android_packages: Array.from(
            new Set([...prev.privateSettings.blocked_android_packages, ...packages])
          ),
          blocked_domains: Array.from(
            new Set([...prev.privateSettings.blocked_domains, ...domains])
          ),
          updated_at: new Date().toISOString(),
        },
      }));
    },
    [hydrateFromSupabase]
  );

  const requestAppSwapVote = useCallback(async () => {
    const cur = stateRef.current;
    if (!cur.group) {
      return { ok: true, message: 'Solo users can edit blocked apps directly.' };
    }
    const prompt = CHAT_MICROCOPY.appSwapPrompt(cur.user.display_name);
    if (cur.mode === 'live') {
      const client = getSupabaseClient();
      if (client) {
        const { error } = await client.rpc('create_vote_request', {
          p_action_type: 'app_swap',
          p_payload: { prompt },
        });
        if (error) return { ok: false, message: error.message };
        await hydrateFromSupabase(cur.user.id);
        return { ok: true, message: 'Private app-swap request sent to Group Chat.' };
      }
    }

    const reqId = makeUuid();
    setState((prev) => ({
      ...prev,
      voteRequests: [
        {
          id: reqId,
          group_id: cur.group!.id,
          requester_id: cur.user.id,
          tier: 2,
          action_type: 'app_swap',
          payload: { prompt },
          status: 'pending',
          required_approvals: 1,
          expires_at: null,
          created_at: new Date().toISOString(),
        },
        ...prev.voteRequests,
      ],
      chatEvents: [
        ...prev.chatEvents,
        {
          id: makeUuid(),
          group_id: cur.group!.id,
          user_id: cur.user.id,
          event_type: 'vote_card',
          payload: { requestId: reqId, categoryTag: 'APP SWAP', prompt },
          created_at: new Date().toISOString(),
        },
      ],
    }));
    return { ok: true, message: 'Anonymous app-swap vote posted to Group Chat.' };
  }, [hydrateFromSupabase]);

  const consumeAppSwapRemoval = useCallback(
    async (nextPackages: string[], nextDomains: string[]) => {
      const cur = stateRef.current;
      if (cur.group && cur.privateSettings.unlocked_swap_credits <= 0) {
        return {
          ok: false,
          message: 'Requires 1 group approval first. Request an App Swap in Settings.',
        };
      }

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const rpcName = cur.group ? 'consume_app_swap' : 'update_solo_blocked_items';
          const { error } = await client.rpc(rpcName, {
            p_packages: nextPackages,
            p_domains: nextDomains,
          });
          if (error) return { ok: false, message: error.message };
          await hydrateFromSupabase(cur.user.id);
          return { ok: true, message: 'Blocked list updated.' };
        }
      }

      setState((prev) => ({
        ...prev,
        privateSettings: {
          ...prev.privateSettings,
          blocked_android_packages: nextPackages,
          blocked_domains: nextDomains,
          unlocked_swap_credits: prev.group
            ? Math.max(0, prev.privateSettings.unlocked_swap_credits - 1)
            : prev.privateSettings.unlocked_swap_credits,
          updated_at: new Date().toISOString(),
        },
      }));
      return { ok: true, message: 'Blocked list updated.' };
    },
    [hydrateFromSupabase]
  );

  const addNote = useCallback(
    async (recipientId: string, body: string, isAnonymous: boolean) => {
      const cur = stateRef.current;
      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.rpc('add_user_note', {
            p_recipient_id: recipientId,
            p_body: body.trim(),
            p_is_anonymous: recipientId === cur.user.id ? false : isAnonymous,
          });
          if (error) return { ok: false, error: error.message };
          await hydrateFromSupabase(cur.user.id);
          return { ok: true };
        }
      }

      let errorMsg: string | undefined;
      setState((prev) => {
        const res = grainReducers.addNote(prev, recipientId, body, isAnonymous);
        errorMsg = res.error;
        return res.nextState;
      });
      return errorMsg ? { ok: false, error: errorMsg } : { ok: true };
    },
    [hydrateFromSupabase]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      const cur = stateRef.current;
      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('delete_user_note', { p_note_id: noteId });
          await hydrateFromSupabase(cur.user.id);
          return;
        }
      }
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== noteId),
      }));
    },
    [hydrateFromSupabase]
  );

  const createGroup = useCallback(
    async (config: {
      groupCapPercent: number;
      weeklyRatchetPercent: number;
      focusHours: FocusHourWindow[];
    }) => {
      const cur = stateRef.current;
      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('create_group', {
            p_group_cap_percent: config.groupCapPercent,
            p_weekly_ratchet_percent: config.weeklyRatchetPercent,
            p_group_focus_hours: config.focusHours,
          });
          await hydrateFromSupabase(cur.user.id);
          return;
        }
      }

      const now = new Date();
      const cap = computeGroupWeeklyCapSeconds(
        [cur.user.daily_limit_seconds],
        config.groupCapPercent
      );
      const newGroupId = makeUuid();
      const newGroup: GrainGroup = {
        id: newGroupId,
        invite_code: makeInviteCode(),
        timezone: cur.user.timezone,
        group_cap_percent: config.groupCapPercent,
        weekly_ratchet_percent: config.weeklyRatchetPercent,
        group_focus_hours: config.focusHours,
        group_weekly_cap_seconds: cap,
        group_remaining_seconds: cap,
        week_start_date: getMondayWeekStartDate(now, cur.user.timezone),
        group_streak: 0,
        solo_since_at: now.toISOString(),
        created_at: now.toISOString(),
      };
      setState((prev) => ({
        ...prev,
        group: newGroup,
        members: [
          {
            userId: prev.user.id,
            displayName: prev.user.display_name,
            avatarUrl: prev.user.avatar_url,
            orbColor: prev.user.orb_color,
            dailyLimitSeconds: prev.user.daily_limit_seconds,
            personalRemainingSeconds: prev.user.personal_remaining_seconds,
            personalStreak: prev.user.personal_streak,
            joinedAt: now.toISOString(),
            hasActivePass: Boolean(prev.activePass),
          },
        ],
        chatEvents: [
          {
            id: makeUuid(),
            group_id: newGroupId,
            user_id: null,
            event_type: 'system_notice',
            payload: { text: CHAT_MICROCOPY.memberJoined(prev.user.display_name) },
            created_at: now.toISOString(),
          },
        ],
      }));
    },
    [hydrateFromSupabase]
  );

  const joinGroup = useCallback(
    async (inviteCode: string) => {
      const code = inviteCode.trim().toUpperCase();
      if (!code) return { ok: false, error: 'Enter an invite code.' };
      const cur = stateRef.current;

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.rpc('join_group', { p_invite_code: code });
          if (error) return { ok: false, error: error.message };
          await hydrateFromSupabase(cur.user.id);
          return { ok: true };
        }
      }

      const demo = createDemoInitialState();
      setState((prev) => ({
        ...prev,
        group: { ...demo.group!, invite_code: code },
        members: demo.members.map((m) =>
          m.userId === prev.user.id
            ? {
                ...m,
                displayName: prev.user.display_name,
                orbColor: prev.user.orb_color,
                dailyLimitSeconds: prev.user.daily_limit_seconds,
                personalRemainingSeconds: prev.user.personal_remaining_seconds,
              }
            : m
        ),
        orbs: demo.orbs,
        chatEvents: demo.chatEvents,
        voteRequests: demo.voteRequests,
        voteResponses: demo.voteResponses,
      }));
      return { ok: true };
    },
    [hydrateFromSupabase]
  );

  const updateGroupRules = useCallback(
    async (next: {
      groupCapPercent: number;
      weeklyRatchetPercent: number;
      focusHours: FocusHourWindow[];
    }) => {
      const cur = stateRef.current;
      if (!cur.group) return { ok: false, message: 'Join a group first.' };

      const isTight = isTighteningGroupChange(
        {
          groupCapPercent: cur.group.group_cap_percent,
          weeklyRatchetPercent: cur.group.weekly_ratchet_percent,
          focusHours: cur.group.group_focus_hours,
        },
        next
      );

      if (cur.mode === 'live') {
        const client = getSupabaseClient();
        if (client) {
          if (isTight) {
            await client.rpc('apply_tier1_tightening', {
              p_group_cap_percent: next.groupCapPercent,
              p_weekly_ratchet_percent: next.weeklyRatchetPercent,
              p_group_focus_hours: next.focusHours,
            });
            await hydrateFromSupabase(cur.user.id);
            return { ok: true, message: 'Tightened group rules applied immediately.' };
          }
          await client.rpc('create_vote_request', {
            p_action_type: 'group_loosen',
            p_payload: {
              groupCapPercent: next.groupCapPercent,
              weeklyRatchetPercent: next.weeklyRatchetPercent,
              focusHours: next.focusHours,
              prompt: `${cur.user.display_name} proposed loosening Group Rules (${next.groupCapPercent}% cap, ${next.weeklyRatchetPercent}% ratchet)`,
            },
          });
          await hydrateFromSupabase(cur.user.id);
          return { ok: true, message: 'Loosening rules requires Majority vote in Group Chat.' };
        }
      }

      if (isTight) {
        const newCap = computeGroupWeeklyCapSeconds(
          cur.members.map((m) => m.dailyLimitSeconds),
          next.groupCapPercent
        );
        setState((prev) => ({
          ...prev,
          group: prev.group
            ? {
                ...prev.group,
                group_cap_percent: next.groupCapPercent,
                weekly_ratchet_percent: next.weeklyRatchetPercent,
                group_focus_hours: next.focusHours,
                group_weekly_cap_seconds: newCap,
                group_remaining_seconds: Math.min(prev.group.group_remaining_seconds, newCap),
              }
            : null,
        }));
        return { ok: true, message: 'Tightened group rules applied immediately.' };
      }

      const reqId = makeUuid();
      const prompt = `${cur.user.display_name} proposed loosening Group Rules (${next.groupCapPercent}% cap, ${next.weeklyRatchetPercent}% ratchet)`;
      setState((prev) => ({
        ...prev,
        voteRequests: [
          {
            id: reqId,
            group_id: cur.group!.id,
            requester_id: cur.user.id,
            tier: 3,
            action_type: 'group_loosen',
            payload: { ...next, prompt },
            status: 'pending',
            required_approvals: getRequiredApprovals('group_loosen', cur.members.length),
            expires_at: null,
            created_at: new Date().toISOString(),
          },
          ...prev.voteRequests,
        ],
        voteResponses: [
          ...prev.voteResponses,
          {
            request_id: reqId,
            voter_id: cur.user.id,
            decision: 'approve',
            created_at: new Date().toISOString(),
          },
        ],
        chatEvents: [
          ...prev.chatEvents,
          {
            id: makeUuid(),
            group_id: cur.group!.id,
            user_id: cur.user.id,
            event_type: 'vote_card',
            payload: { requestId: reqId, categoryTag: 'GROUP RULE', prompt },
            created_at: new Date().toISOString(),
          },
        ],
      }));
      return { ok: true, message: 'Majority vote posted to Group Chat.' };
    },
    [hydrateFromSupabase]
  );

  const requestLeaveGroup = useCallback(async () => {
    const cur = stateRef.current;
    if (!cur.group) return { ok: false, message: 'Not currently in a group.' };

    const check = canCreateVoteRequest('leave_group', cur.voteRequests);
    if (!check.allowed) {
      return { ok: false, message: check.reason ?? 'A leave vote is already open.' };
    }

    const prompt = `${cur.user.display_name} requested to leave the group.`;

    if (cur.mode === 'live') {
      const client = getSupabaseClient();
      if (client) {
        const { error } = await client.rpc('create_vote_request', {
          p_action_type: 'leave_group',
          p_payload: { prompt },
        });
        if (error) return { ok: false, message: error.message };
        await hydrateFromSupabase(cur.user.id);
        return { ok: true, message: 'Leave request posted to Group Chat.' };
      }
    }

    if (cur.members.length <= 1) {
      setState((prev) => ({
        ...prev,
        group: null,
        chatEvents: [],
        voteRequests: [],
        voteResponses: [],
      }));
      return { ok: true, message: 'Left solo group.' };
    }

    const reqId = makeUuid();
    const expiresAt = new Date(Date.now() + GRAIN_BOUNDS.LEAVE_INACTIVITY_DAYS * 86_400_000);
    setState((prev) => ({
      ...prev,
      voteRequests: [
        {
          id: reqId,
          group_id: cur.group!.id,
          requester_id: cur.user.id,
          tier: 3,
          action_type: 'leave_group',
          payload: { prompt },
          status: 'pending',
          required_approvals: getRequiredApprovals('leave_group', cur.members.length),
          expires_at: expiresAt.toISOString(),
          created_at: new Date().toISOString(),
        },
        ...prev.voteRequests,
      ],
      voteResponses: [
        ...prev.voteResponses,
        {
          request_id: reqId,
          voter_id: cur.user.id,
          decision: 'approve',
          created_at: new Date().toISOString(),
        },
      ],
      chatEvents: [
        ...prev.chatEvents,
        {
          id: makeUuid(),
          group_id: cur.group!.id,
          user_id: cur.user.id,
          event_type: 'vote_card',
          payload: { requestId: reqId, categoryTag: 'LEAVE REQUEST', prompt },
          created_at: new Date().toISOString(),
        },
      ],
    }));
    return { ok: true, message: 'Majority leave vote posted to Group Chat.' };
  }, [hydrateFromSupabase]);

  const rerollBlockScreen = useCallback(() => {
    setState((prev) => ({
      ...prev,
      previewBlockScreen: selectBlockScreenItem(prev.user.tone_mode, prev.notes),
    }));
  }, []);

  const resetOnboardingForPreview = useCallback(() => {
    setState((prev) => ({
      ...prev,
      onboardingCompleted: false,
      isReplayingOnboarding: true,
    }));
  }, []);

  const value = useMemo<GrainContextValue>(
    () => ({
      state,
      nowMs,
      inFocusHours,
      activeFocusEnd,
      floorUsedToday,
      floorState,
      isFloorActive,
      remainingFloorSeconds,
      remainingPassSeconds,
      signIn,
      signOut,
      completeOnboarding,
      finishOnboardingReplay,
      updateProfile,
      startPass,
      requestFocusUnlock,
      stopPassEarly,
      triggerSafetyFloor,
      stopSafetyFloorEarly,
      sendChatMessage,
      castVote,
      requestDailyLimitChange,
      addBlockedItems,
      requestAppSwapVote,
      consumeAppSwapRemoval,
      addNote,
      deleteNote,
      createGroup,
      joinGroup,
      updateGroupRules,
      requestLeaveGroup,
      rerollBlockScreen,
      resetOnboardingForPreview,
    }),
    [
      activeFocusEnd,
      addBlockedItems,
      addNote,
      castVote,
      completeOnboarding,
      finishOnboardingReplay,
      consumeAppSwapRemoval,
      createGroup,
      deleteNote,
      floorState,
      floorUsedToday,
      inFocusHours,
      isFloorActive,
      joinGroup,
      nowMs,
      remainingFloorSeconds,
      remainingPassSeconds,
      requestAppSwapVote,
      requestDailyLimitChange,
      requestFocusUnlock,
      requestLeaveGroup,
      rerollBlockScreen,
      resetOnboardingForPreview,
      sendChatMessage,
      signIn,
      signOut,
      startPass,
      state,
      stopPassEarly,
      stopSafetyFloorEarly,
      triggerSafetyFloor,
      updateGroupRules,
      updateProfile,
    ]
  );

  return <GrainContext.Provider value={value}>{children}</GrainContext.Provider>;
}

export function useGrain(): GrainContextValue {
  const ctx = useContext(GrainContext);
  if (!ctx) {
    throw new Error('useGrain must be used within GrainProvider');
  }
  return ctx;
}
