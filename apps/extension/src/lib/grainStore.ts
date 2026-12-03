import {
  CHAT_MICROCOPY,
  GRAIN_BOUNDS,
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
  getVoteTier,
  isInFocusHours,
  isTighteningGroupChange,
  isTighteningPersonalLimit,
  subscribeToGroupRealtime,
  subscribeToUserRealtime,
  type ChatEvent,
  type FocusHourWindow,
  type GrainGroup,
  type GrainPass,
  type GrainUser,
  type OrbSessionInput,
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
import { useEffect, useSyncExternalStore } from 'react';
import {
  getSupabaseClient,
  isCloudConfigured,
  signInWithGooglePkce,
  signOutSupabase,
} from './auth';
import { normalizeDomain } from './dnrRules';
import {
  STORAGE_KEYS,
  notifyBackgroundSyncRules,
  storageGet,
  storageSet,
  type DnrSyncState,
} from './storage';

export interface GroupMemberProfile {
  userId: string;
  displayName: string;
  orbColor: string;
  avatarUrl: string | null;
  personalStreak: number;
  dailyLimitSeconds: number;
  personalRemainingSeconds: number;
  joinedAt: string;
}

export interface GrainAppState {
  initialized: boolean;
  loading: boolean;
  mode: 'demo' | 'cloud';
  authenticated: boolean;
  onboardingCompleted: boolean;
  isReplayingOnboarding: boolean;
  authError: string | null;
  actionBanner: string | null;
  currentUser: GrainUser;
  privateSettings: UserPrivateSettings;
  notes: UserNote[];
  group: GrainGroup | null;
  members: GroupMemberProfile[];
  activePass: GrainPass | null;
  groupActivePasses: GrainPass[];
  sessionOrbs: SessionOrb[];
  chatEvents: ChatEvent[];
  voteRequests: VoteRequest[];
  voteResponses: VoteResponse[];
  floorExpiresAt: string | null;
}

const DEMO_IDS = {
  YOU: '11111111-1111-4111-8111-111111111111',
  MAYA: '22222222-2222-4222-8222-222222222222',
  LEO: '33333333-3333-4333-8333-333333333333',
  SAM: '44444444-4444-4444-8444-444444444444',
  KAI: '66666666-6666-4666-8666-666666666666',
  GROUP: '55555555-5555-4555-8555-555555555555',
} as const;

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

function createInitialDemoState(): GrainAppState {
  const now = new Date();
  const tz = getLocalTimezone();
  const todayStr = getLocalDateString(now, tz);
  const mondayStr = getMondayWeekStartDate(now, tz);
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const you: GrainUser = {
    id: DEMO_IDS.YOU,
    display_name: 'Alex',
    orb_color: '#EC4899',
    avatar_url: 'preset:alex',
    timezone: tz,
    daily_limit_seconds: 5400,
    starting_daily_limit_seconds: 5400,
    personal_remaining_seconds: 4680, // 1h 18m LEFT TODAY
    personal_reset_date: todayStr,
    floor_used_date: null,
    floor_remaining_seconds: 300,
    tone_mode: 'roast',
    personal_streak: 9,
    pending_daily_limit_seconds: null,
    pending_daily_limit_effective_monday: null,
    created_at: daysAgo(21),
  };

  const members: GroupMemberProfile[] = [
    {
      userId: DEMO_IDS.YOU,
      displayName: 'Alex',
      orbColor: '#EC4899',
      avatarUrl: 'preset:alex',
      personalStreak: 9,
      dailyLimitSeconds: 3600,
      personalRemainingSeconds: 4680,
      joinedAt: daysAgo(21),
    },
    {
      userId: DEMO_IDS.MAYA,
      displayName: 'Maya',
      orbColor: '#00C2FF',
      avatarUrl: 'preset:maya',
      personalStreak: 12,
      dailyLimitSeconds: 2700,
      personalRemainingSeconds: 2100,
      joinedAt: daysAgo(21),
    },
    {
      userId: DEMO_IDS.LEO,
      displayName: 'Leo',
      orbColor: '#FF5C00',
      avatarUrl: 'preset:leo',
      personalStreak: 6,
      dailyLimitSeconds: 3600,
      personalRemainingSeconds: 2520,
      joinedAt: daysAgo(19),
    },
    {
      userId: DEMO_IDS.SAM,
      displayName: 'Sam',
      orbColor: '#2563EB',
      avatarUrl: 'preset:sam',
      personalStreak: 4,
      dailyLimitSeconds: 3600,
      personalRemainingSeconds: 2820,
      joinedAt: daysAgo(14),
    },
    {
      userId: DEMO_IDS.KAI,
      displayName: 'Kai',
      orbColor: '#F59E0B',
      avatarUrl: 'preset:kai',
      personalStreak: 8,
      dailyLimitSeconds: 2700,
      personalRemainingSeconds: 2100,
      joinedAt: daysAgo(12),
    },
  ];

  const weeklyCap = computeGroupWeeklyCapSeconds(
    members.map((m) => m.dailyLimitSeconds),
    60
  );

  const group: GrainGroup = {
    id: DEMO_IDS.GROUP,
    invite_code: 'GRAIN-8K4P',
    timezone: tz,
    group_cap_percent: 60,
    weekly_ratchet_percent: 10,
    group_focus_hours: [
      {
        id: 'focus-deep-work',
        label: 'Deep Work',
        weekdays: [1, 2, 3, 4, 5],
        startMinutes: 9 * 60,
        endMinutes: 12 * 60,
      },
    ],
    group_weekly_cap_seconds: weeklyCap,
    group_remaining_seconds: 42120, // 11h 42m LEFT
    week_start_date: mondayStr,
    group_streak: 3,
    solo_since_at: null,
    created_at: daysAgo(21),
  };

  const orbs: SessionOrb[] = [
    {
      id: 'orb-1',
      pass_id: 'pass-1',
      user_id: DEMO_IDS.MAYA,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#00C2FF',
      duration_seconds: 720,
      created_at: hoursAgo(4.2),
    },
    {
      id: 'orb-2',
      pass_id: 'pass-2',
      user_id: DEMO_IDS.YOU,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#EC4899',
      duration_seconds: 860,
      created_at: hoursAgo(3.1),
    },
    {
      id: 'orb-3',
      pass_id: 'pass-3',
      user_id: DEMO_IDS.LEO,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#FF5C00',
      duration_seconds: 640,
      created_at: hoursAgo(2.2),
    },
    {
      id: 'orb-4',
      pass_id: 'pass-4',
      user_id: DEMO_IDS.SAM,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#2563EB',
      duration_seconds: 780,
      created_at: hoursAgo(1.4),
    },
    {
      id: 'orb-5',
      pass_id: 'pass-5',
      user_id: DEMO_IDS.KAI,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#F59E0B',
      duration_seconds: 600,
      created_at: hoursAgo(0.8),
    },
    {
      id: 'orb-6',
      pass_id: 'pass-6',
      user_id: DEMO_IDS.MAYA,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#00C2FF',
      duration_seconds: 480,
      created_at: daysAgo(2),
    },
    {
      id: 'orb-7',
      pass_id: 'pass-7',
      user_id: DEMO_IDS.LEO,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#FF5C00',
      duration_seconds: 960,
      created_at: daysAgo(3),
    },
    {
      id: 'orb-8',
      pass_id: 'pass-8',
      user_id: DEMO_IDS.SAM,
      group_id: DEMO_IDS.GROUP,
      orb_color: '#2563EB',
      duration_seconds: 1080,
      created_at: daysAgo(10),
    },
  ];

  const voteReqId = '66666666-6666-4666-8666-666666666666';
  const voteRequests: VoteRequest[] = [
    {
      id: voteReqId,
      group_id: DEMO_IDS.GROUP,
      requester_id: DEMO_IDS.SAM,
      tier: 2,
      action_type: 'app_swap',
      payload: {
        prompt: CHAT_MICROCOPY.appSwapPrompt('Sam'),
        requesterName: 'Sam',
      },
      status: 'pending',
      required_approvals: 1,
      expires_at: null,
      created_at: hoursAgo(0.6),
    },
  ];

  const voteResponses: VoteResponse[] = [
    {
      request_id: voteReqId,
      voter_id: DEMO_IDS.SAM,
      decision: 'approve',
      created_at: hoursAgo(0.6),
    },
  ];

  const chatEvents: ChatEvent[] = [
    {
      id: 'chat-1',
      group_id: DEMO_IDS.GROUP,
      user_id: null,
      event_type: 'system_notice',
      payload: { text: CHAT_MICROCOPY.memberJoined('Sam') },
      created_at: daysAgo(2),
    },
    {
      id: 'chat-2',
      group_id: DEMO_IDS.GROUP,
      user_id: DEMO_IDS.MAYA,
      event_type: 'unlock_log',
      payload: {
        displayName: 'Maya',
        minutes: 12,
        excuse: 'Catch-up (Stories, Posts, etc.)',
      },
      created_at: hoursAgo(4.2),
    },
    {
      id: 'chat-3',
      group_id: DEMO_IDS.GROUP,
      user_id: DEMO_IDS.LEO,
      event_type: 'message',
      payload: { text: 'Holding steady through deep work today 💪' },
      created_at: hoursAgo(2.0),
    },
    {
      id: 'chat-4',
      group_id: DEMO_IDS.GROUP,
      user_id: DEMO_IDS.SAM,
      event_type: 'vote_card',
      payload: {
        requestId: voteReqId,
        categoryTag: 'APP SWAP',
        prompt: CHAT_MICROCOPY.appSwapPrompt('Sam'),
      },
      created_at: hoursAgo(0.6),
    },
  ];

  const notes: UserNote[] = [
    {
      id: 'note-1',
      recipient_id: DEMO_IDS.YOU,
      sender_id: DEMO_IDS.MAYA,
      sender_name: 'Maya',
      is_anonymous: false,
      body: 'Close the tab and drink a glass of water first 💧',
      created_at: daysAgo(2),
    },
    {
      id: 'note-2',
      recipient_id: DEMO_IDS.YOU,
      sender_id: DEMO_IDS.LEO,
      sender_name: null,
      is_anonymous: true,
      body: "Don't trade your evening for 15-second clips.",
      created_at: daysAgo(1),
    },
    {
      id: 'note-3',
      recipient_id: DEMO_IDS.YOU,
      sender_id: DEMO_IDS.YOU,
      sender_name: 'Alex',
      is_anonymous: false,
      body: 'Finish the draft first, then take 10m guilt-free.',
      created_at: hoursAgo(6),
    },
  ];

  // Live active pass preview for Maya so Group Clock shows the tilted LIVE sticker
  const mayaLivePass: GrainPass = {
    id: 'pass-maya-live',
    user_id: DEMO_IDS.MAYA,
    group_id: DEMO_IDS.GROUP,
    excuse_type: 'quick_dm',
    excuse_text: null,
    planned_seconds: 300,
    actual_seconds: null,
    status: 'active',
    started_at: new Date(now.getTime() - 90_000).toISOString(),
    expires_at: new Date(now.getTime() + 210_000).toISOString(),
    ended_at: null,
  };

  return {
    initialized: true,
    loading: false,
    mode: 'demo',
    authenticated: true,
    onboardingCompleted: true,
    isReplayingOnboarding: false,
    authError: null,
    actionBanner: null,
    currentUser: you,
    privateSettings: {
      user_id: DEMO_IDS.YOU,
      blocked_domains: ['instagram.com', 'tiktok.com', 'youtube.com', 'x.com'],
      blocked_ios_tokens: null,
      blocked_android_packages: [],
      unlocked_swap_credits: 0,
      updated_at: now.toISOString(),
    },
    notes,
    group,
    members,
    activePass: null,
    groupActivePasses: [mayaLivePass],
    sessionOrbs: orbs,
    chatEvents,
    voteRequests,
    voteResponses,
    floorExpiresAt: null,
  };
}

class GrainStore {
  private state: GrainAppState = createInitialDemoState();
  private listeners = new Set<() => void>();
  private cleanupRealtime: (() => void) | null = null;
  private bootPromise: Promise<void> | null = null;

  getSnapshot = (): GrainAppState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(partial: Partial<GrainAppState>): void {
    this.state = { ...this.state, ...partial };
    for (const l of this.listeners) l();
  }

  private async persistDemoAndSyncDnr(): Promise<void> {
    if (this.state.mode === 'demo') {
      await storageSet(STORAGE_KEYS.DEMO_STATE, this.state);
    }
    const syncState: DnrSyncState = {
      blocked_domains: this.state.privateSettings.blocked_domains,
      activePass: this.state.activePass
        ? {
            id: this.state.activePass.id,
            expires_at: this.state.activePass.expires_at,
            planned_seconds: this.state.activePass.planned_seconds,
            started_at: this.state.activePass.started_at,
          }
        : null,
      floorExpiresAt: this.state.floorExpiresAt,
      updatedAt: new Date().toISOString(),
    };
    await notifyBackgroundSyncRules(syncState);
  }

  async init(): Promise<void> {
    if (this.bootPromise) return this.bootPromise;
    this.bootPromise = this._initInternal();
    return this.bootPromise;
  }

  private async _initInternal(): Promise<void> {
    if (!isCloudConfigured()) {
      const saved = await storageGet<GrainAppState>(STORAGE_KEYS.DEMO_STATE);
      if (saved && saved.currentUser) {
        // Refresh Maya's demo active pass relative to now if expired so LIVE badge stays lively on fresh open
        const dnrSync = await storageGet<DnrSyncState>(STORAGE_KEYS.DNR_SYNC);
        this.state = {
          ...saved,
          initialized: true,
          loading: false,
          mode: 'demo',
          isReplayingOnboarding: false,
          floorExpiresAt: dnrSync?.floorExpiresAt ?? saved.floorExpiresAt ?? null,
        };
        await this.finalizeExpiredPassIfNeeded();
      } else {
        this.state = createInitialDemoState();
      }
      this.emit({});
      await this.persistDemoAndSyncDnr();
      return;
    }

    // Cloud mode
    this.emit({ mode: 'cloud', loading: true });
    await this.refreshCloudState();
  }

  async refreshCloudState(): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    try {
      const {
        data: { session },
      } = await client.auth.getSession();

      if (!session?.user) {
        this.cleanupRealtime?.();
        this.cleanupRealtime = null;
        this.emit({
          initialized: true,
          loading: false,
          mode: 'cloud',
          authenticated: false,
          onboardingCompleted: false,
          isReplayingOnboarding: false,
        });
        return;
      }

      const userId = session.user.id;
      const { data: userRow, error: userErr } = await client
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (userErr || !userRow) {
        this.emit({
          initialized: true,
          loading: false,
          mode: 'cloud',
          authenticated: true,
          onboardingCompleted: false,
          authError: userErr?.message ?? null,
        });
        return;
      }

      const [{ data: privRow }, { data: notesRows }, { data: memberRow }] = await Promise.all([
        client.from('user_private_settings').select('*').eq('user_id', userId).maybeSingle(),
        client
          .from('user_notes')
          .select('*')
          .eq('recipient_id', userId)
          .order('created_at', { ascending: false }),
        client.from('group_members').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      let group: GrainGroup | null = null;
      let members: GroupMemberProfile[] = [];
      let sessionOrbs: SessionOrb[] = [];
      let chatEvents: ChatEvent[] = [];
      let voteRequests: VoteRequest[] = [];
      let voteResponses: VoteResponse[] = [];
      let groupActivePasses: GrainPass[] = [];

      if (memberRow?.group_id) {
        const gid = memberRow.group_id as string;
        const [
          { data: gRow },
          { data: gmRows },
          { data: uRows },
          { data: orbRows },
          { data: chatRows },
          { data: vrRows },
          { data: passRows },
        ] = await Promise.all([
          client.from('groups').select('*').eq('id', gid).single(),
          client.from('group_members').select('*').eq('group_id', gid),
          client.from('users').select('*'),
          client
            .from('session_orbs')
            .select('*')
            .eq('group_id', gid)
            .order('created_at', { ascending: true }),
          client
            .from('chat_events')
            .select('*')
            .eq('group_id', gid)
            .order('created_at', { ascending: true }),
          client
            .from('vote_requests')
            .select('*')
            .eq('group_id', gid)
            .order('created_at', { ascending: true }),
          client.from('passes').select('*').eq('group_id', gid).eq('status', 'active'),
        ]);

        group = (gRow as GrainGroup | null) ?? null;
        const userMap = new Map<string, GrainUser>();
        for (const u of (uRows ?? []) as GrainUser[]) {
          userMap.set(u.id, u);
        }
        members = ((gmRows ?? []) as Array<{ user_id: string; orb_color: string; joined_at: string }>).map(
          (gm) => {
            const u = userMap.get(gm.user_id);
            return {
              userId: gm.user_id,
              displayName: u?.display_name ?? 'Member',
              orbColor: u?.orb_color ?? gm.orb_color,
              avatarUrl: u?.avatar_url ?? null,
              personalStreak: u?.personal_streak ?? 0,
              dailyLimitSeconds: u?.daily_limit_seconds ?? 3600,
              personalRemainingSeconds: u?.personal_remaining_seconds ?? 3600,
              joinedAt: gm.joined_at,
            };
          }
        );
        sessionOrbs = (orbRows ?? []) as SessionOrb[];
        chatEvents = (chatRows ?? []) as ChatEvent[];
        voteRequests = (vrRows ?? []) as VoteRequest[];
        groupActivePasses = (passRows ?? []) as GrainPass[];

        if (voteRequests.length > 0) {
          const { data: vrespRows } = await client
            .from('vote_responses')
            .select('*')
            .in(
              'request_id',
              voteRequests.map((v) => v.id)
            );
          voteResponses = (vrespRows ?? []) as VoteResponse[];
        }
      } else {
        const [{ data: orbRows }, { data: selfPasses }] = await Promise.all([
          client
            .from('session_orbs')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: true }),
          client.from('passes').select('*').eq('user_id', userId).eq('status', 'active'),
        ]);
        sessionOrbs = (orbRows ?? []) as SessionOrb[];
        groupActivePasses = (selfPasses ?? []) as GrainPass[];
      }

      const activePass = groupActivePasses.find((p) => p.user_id === userId && p.status === 'active') ?? null;
      const dnrSync = await storageGet<DnrSyncState>(STORAGE_KEYS.DNR_SYNC);
      const userObj = userRow as GrainUser & { onboarding_completed?: boolean };

      this.emit({
        initialized: true,
        loading: false,
        mode: 'cloud',
        authenticated: true,
        onboardingCompleted: Boolean(userObj.onboarding_completed ?? true),
        isReplayingOnboarding: false,
        currentUser: userObj,
        privateSettings: (privRow as UserPrivateSettings | null) ?? {
          user_id: userId,
          blocked_domains: [],
          blocked_ios_tokens: null,
          blocked_android_packages: [],
          unlocked_swap_credits: 0,
          updated_at: new Date().toISOString(),
        },
        notes: (notesRows ?? []) as UserNote[],
        group,
        members,
        activePass,
        groupActivePasses,
        sessionOrbs,
        chatEvents,
        voteRequests,
        voteResponses,
        floorExpiresAt: dnrSync?.floorExpiresAt ?? null,
      });

      this.setupCloudRealtime(userId, group?.id ?? null);
      await this.persistDemoAndSyncDnr();
    } catch (err) {
      this.emit({
        initialized: true,
        loading: false,
        authError: err instanceof Error ? err.message : 'Failed to load Grain data.',
      });
    }
  }

  private setupCloudRealtime(userId: string, groupId: string | null): void {
    const client = getSupabaseClient();
    if (!client) return;
    this.cleanupRealtime?.();
    const unsubUser = subscribeToUserRealtime(client, userId, {
      onUserChange: () => void this.refreshCloudState(),
      onPrivateSettingsChange: () => void this.refreshCloudState(),
      onPassesChange: () => void this.refreshCloudState(),
    });
    const unsubGroup = groupId
      ? subscribeToGroupRealtime(client, groupId, {
          onGroupChange: () => void this.refreshCloudState(),
          onMembersChange: () => void this.refreshCloudState(),
          onChatChange: () => void this.refreshCloudState(),
          onVotesChange: () => void this.refreshCloudState(),
          onOrbsChange: () => void this.refreshCloudState(),
        })
      : () => {};

    this.cleanupRealtime = () => {
      unsubUser();
      unsubGroup();
    };
  }

  clearActionBanner(): void {
    this.emit({ actionBanner: null });
  }

  async signInWithGoogle(): Promise<{ ok: boolean; error?: string }> {
    if (this.state.mode === 'demo') {
      this.emit({ authenticated: true, authError: null });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }
    const res =
      typeof chrome !== 'undefined' && chrome.runtime?.sendMessage
        ? await chrome.runtime.sendMessage<{ type: string }, { ok: boolean; error?: string }>({
            type: 'SIGN_IN_GOOGLE',
          })
        : await signInWithGooglePkce();
    if (!res?.ok) {
      this.emit({ authError: res?.error ?? 'Sign-in failed' });
      return res ?? { ok: false, error: 'Sign-in failed' };
    }
    await this.refreshCloudState();
    return { ok: true };
  }

  async signOut(): Promise<void> {
    if (this.state.mode === 'cloud') {
      await signOutSupabase();
      this.cleanupRealtime?.();
      this.cleanupRealtime = null;
      this.emit({ authenticated: false, onboardingCompleted: false });
      return;
    }
    this.emit({ authenticated: false, onboardingCompleted: false });
    await this.persistDemoAndSyncDnr();
  }

  async replayOnboarding(): Promise<void> {
    // Replaying onboarding enters read-only walkthrough mode so saved settings cannot be overwritten
    this.emit({
      onboardingCompleted: false,
      isReplayingOnboarding: true,
      authenticated: true,
    });
    await this.persistDemoAndSyncDnr();
  }

  async finishOnboardingReplay(): Promise<void> {
    this.emit({
      onboardingCompleted: true,
      isReplayingOnboarding: false,
    });
    await this.persistDemoAndSyncDnr();
  }

  async completeOnboarding(payload: {
    displayName: string;
    orbColor: string;
    avatarUrl?: string | null;
    dailyLimitSeconds: number;
    toneMode: ToneMode;
    blockedDomains: string[];
  }): Promise<{ ok: boolean; error?: string }> {
    if (this.state.isReplayingOnboarding) {
      await this.finishOnboardingReplay();
      return { ok: true };
    }

    const cleanDomains = payload.blockedDomains
      .map(normalizeDomain)
      .filter((d): d is string => Boolean(d));
    const clampedDaily = clampDailyLimitSeconds(payload.dailyLimitSeconds);
    const chosenAvatar = payload.avatarUrl ?? 'preset:alex';

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('complete_onboarding', {
        p_display_name: payload.displayName.trim() || 'Grain User',
        p_orb_color: payload.orbColor,
        p_avatar_url: chosenAvatar,
        p_timezone: getLocalTimezone(),
        p_daily_limit_seconds: clampedDaily,
        p_tone_mode: payload.toneMode,
        p_blocked_domains: cleanDomains,
        p_blocked_android_packages: [],
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const updatedUser: GrainUser = {
      ...this.state.currentUser,
      display_name: payload.displayName.trim() || this.state.currentUser.display_name,
      orb_color: payload.orbColor,
      avatar_url: chosenAvatar,
      daily_limit_seconds: clampedDaily,
      starting_daily_limit_seconds: clampedDaily,
      personal_remaining_seconds: clampedDaily,
      tone_mode: payload.toneMode,
    };

    const updatedMembers = this.state.members.map((m) =>
      m.userId === updatedUser.id
        ? {
            ...m,
            displayName: updatedUser.display_name,
            orbColor: updatedUser.orb_color,
            avatarUrl: updatedUser.avatar_url,
            dailyLimitSeconds: clampedDaily,
            personalRemainingSeconds: clampedDaily,
          }
        : m
    );

    const updatedGroup = this.state.group
      ? {
          ...this.state.group,
          group_weekly_cap_seconds: computeGroupWeeklyCapSeconds(
            updatedMembers.map((m) => m.dailyLimitSeconds),
            this.state.group.group_cap_percent
          ),
        }
      : null;

    this.emit({
      authenticated: true,
      onboardingCompleted: true,
      isReplayingOnboarding: false,
      currentUser: updatedUser,
      members: updatedMembers,
      group: updatedGroup,
      sessionOrbs: this.state.sessionOrbs.map((o) =>
        o.user_id === updatedUser.id ? { ...o, orb_color: updatedUser.orb_color } : o
      ),
      privateSettings: {
        ...this.state.privateSettings,
        blocked_domains: cleanDomains,
        updated_at: new Date().toISOString(),
      },
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  getRemainingSecondsSnapshot(): {
    personalRemaining: number;
    groupRemaining: number | null;
    inFocusHours: boolean;
    focusWindowEnd: Date | null;
  } {
    const now = new Date();
    const { currentUser, group } = this.state;
    const inFocus =
      group !== null &&
      group.group_focus_hours.length > 0 &&
      isInFocusHours(now, group.timezone, group.group_focus_hours);
    const focusEnd =
      inFocus && group
        ? getActiveFocusWindowEnd(now, group.timezone, group.group_focus_hours)
        : null;
    return {
      personalRemaining: currentUser.personal_remaining_seconds,
      groupRemaining: group ? group.group_remaining_seconds : null,
      inFocusHours: inFocus,
      focusWindowEnd: focusEnd,
    };
  }

  getPersonalOrbsToday(): OrbSessionInput[] {
    const now = new Date();
    const todayStr = getLocalDateString(now, this.state.currentUser.timezone);
    const memberMap = new Map(this.state.members.map((m) => [m.userId, m]));
    return this.state.sessionOrbs
      .filter((o) => {
        if (o.user_id !== this.state.currentUser.id) return false;
        return getLocalDateString(new Date(o.created_at), this.state.currentUser.timezone) === todayStr;
      })
      .map((o) => ({
        id: o.id,
        userId: o.user_id,
        memberName: memberMap.get(o.user_id)?.displayName ?? this.state.currentUser.display_name,
        orbColor: this.state.currentUser.orb_color,
        durationSeconds: o.duration_seconds,
        createdAt: o.created_at,
      }));
  }

  getMemberOrbsToday(memberId: string): OrbSessionInput[] {
    const now = new Date();
    const todayStr = getLocalDateString(now, this.state.currentUser.timezone);
    const member = this.state.members.find((m) => m.userId === memberId);
    return this.state.sessionOrbs
      .filter((o) => {
        if (o.user_id !== memberId) return false;
        return getLocalDateString(new Date(o.created_at), this.state.currentUser.timezone) === todayStr;
      })
      .map((o) => ({
        id: o.id,
        userId: o.user_id,
        memberName: member?.displayName ?? 'Member',
        orbColor: o.orb_color,
        durationSeconds: o.duration_seconds,
        createdAt: o.created_at,
      }));
  }

  getGroupWeeklyOrbs(): OrbSessionInput[] {
    const memberMap = new Map(this.state.members.map((m) => [m.userId, m]));
    const weekStart = this.state.group?.week_start_date;
    const tz = this.state.group?.timezone ?? this.state.currentUser.timezone;
    return this.state.sessionOrbs
      .filter((o) => {
        if (!weekStart) return true;
        return getMondayWeekStartDate(new Date(o.created_at), tz) === weekStart;
      })
      .map((o) => ({
        id: o.id,
        userId: o.user_id,
        memberName: memberMap.get(o.user_id)?.displayName ?? 'Member',
        orbColor: o.orb_color,
        durationSeconds: o.duration_seconds,
        createdAt: o.created_at,
      }));
  }

  getSafetyFloorState(nowMs: number = Date.now()): SafetyFloorState {
    const today = getLocalDateString(new Date(nowMs), this.state.currentUser.timezone);
    return evaluateSafetyFloorState({
      floorUsedDate: this.state.currentUser.floor_used_date,
      floorRemainingSeconds: this.state.currentUser.floor_remaining_seconds ?? 300,
      floorExpiresAt: this.state.floorExpiresAt,
      localToday: today,
      nowMs,
    });
  }

  async finalizeExpiredPassIfNeeded(): Promise<void> {
    const nowMs = Date.now();
    let changed = false;

    if (this.state.floorExpiresAt && Date.parse(this.state.floorExpiresAt) <= nowMs) {
      this.state = {
        ...this.state,
        floorExpiresAt: null,
        currentUser: {
          ...this.state.currentUser,
          floor_remaining_seconds: 0,
        },
      };
      changed = true;
    }

    const pass = this.state.activePass;
    if (pass && pass.status === 'active' && Date.parse(pass.expires_at) <= nowMs) {
      if (this.state.mode === 'cloud') {
        const client = getSupabaseClient();
        if (client) {
          await client.rpc('finalize_expired_passes');
          await this.refreshCloudState();
          return;
        }
      }

      const completedOrb: SessionOrb = {
        id: makeUuid(),
        pass_id: pass.id,
        user_id: pass.user_id,
        group_id: pass.group_id,
        orb_color: this.state.currentUser.orb_color,
        duration_seconds: pass.planned_seconds,
        created_at: pass.expires_at,
      };
      this.state = {
        ...this.state,
        activePass: null,
        groupActivePasses: this.state.groupActivePasses.filter((p) => p.id !== pass.id),
        sessionOrbs: [...this.state.sessionOrbs, completedOrb],
      };
      changed = true;
    }

    if (changed) {
      this.emit({});
      await this.persistDemoAndSyncDnr();
    }
  }

  async startPass(
    requestedSeconds: number,
    excuseType: UnlockExcuseType,
    excuseText: string | null
  ): Promise<{ ok: boolean; error?: string }> {
    if (this.state.activePass && Date.parse(this.state.activePass.expires_at) > Date.now()) {
      return { ok: false, error: 'You already have an active pass running.' };
    }

    const clamped = clampPassSeconds(
      requestedSeconds,
      this.state.currentUser.personal_remaining_seconds,
      this.state.group ? this.state.group.group_remaining_seconds : null
    );
    if (clamped === null) {
      return { ok: false, error: 'Out of sand — wait for reset.' };
    }

    const cleanText = excuseText?.trim().slice(0, GRAIN_BOUNDS.MAX_EXCUSE_CHARS) || null;

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('start_pass', {
        p_planned_seconds: clamped,
        p_excuse_type: excuseType,
        p_excuse_text: cleanText,
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + clamped * 1000);
    const newPass: GrainPass = {
      id: makeUuid(),
      user_id: this.state.currentUser.id,
      group_id: this.state.group?.id ?? null,
      excuse_type: excuseType,
      excuse_text: cleanText,
      planned_seconds: clamped,
      actual_seconds: null,
      status: 'active',
      started_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      ended_at: null,
    };

    const nextPersonal = Math.max(0, this.state.currentUser.personal_remaining_seconds - clamped);
    const nextGroup = this.state.group
      ? {
          ...this.state.group,
          group_remaining_seconds: Math.max(0, this.state.group.group_remaining_seconds - clamped),
        }
      : null;

    const excuseLabel =
      cleanText ??
      PRESET_EXCUSES.find((e) => e.id === excuseType)?.label ??
      'Unlock';

    const nextChatEvents = [...this.state.chatEvents];
    if (this.state.group) {
      nextChatEvents.push({
        id: makeUuid(),
        group_id: this.state.group.id,
        user_id: this.state.currentUser.id,
        event_type: 'unlock_log',
        payload: {
          displayName: this.state.currentUser.display_name,
          minutes: Math.round(clamped / 60),
          excuse: excuseLabel,
        },
        created_at: now.toISOString(),
      });
    }

    this.emit({
      activePass: newPass,
      groupActivePasses: [...this.state.groupActivePasses, newPass],
      currentUser: {
        ...this.state.currentUser,
        personal_remaining_seconds: nextPersonal,
      },
      members: this.state.members.map((m) =>
        m.userId === this.state.currentUser.id
          ? { ...m, personalRemainingSeconds: nextPersonal }
          : m
      ),
      group: nextGroup,
      chatEvents: nextChatEvents,
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async stopPassEarly(): Promise<{ ok: boolean; error?: string }> {
    const pass = this.state.activePass;
    if (!pass) return { ok: false, error: 'No active pass.' };

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('stop_pass_early', { p_pass_id: pass.id });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const nowIso = new Date().toISOString();
    const { actualSeconds, refundSeconds } = computeEarlyStopRefund(
      pass.planned_seconds,
      pass.started_at,
      nowIso
    );

    const nextPersonal = Math.min(
      this.state.currentUser.daily_limit_seconds,
      this.state.currentUser.personal_remaining_seconds + refundSeconds
    );
    const nextGroup = this.state.group
      ? {
          ...this.state.group,
          group_remaining_seconds: Math.min(
            this.state.group.group_weekly_cap_seconds,
            this.state.group.group_remaining_seconds + refundSeconds
          ),
        }
      : null;

    const newOrb: SessionOrb = {
      id: makeUuid(),
      pass_id: pass.id,
      user_id: this.state.currentUser.id,
      group_id: this.state.group?.id ?? null,
      orb_color: this.state.currentUser.orb_color,
      duration_seconds: Math.max(1, actualSeconds),
      created_at: nowIso,
    };

    this.emit({
      activePass: null,
      groupActivePasses: this.state.groupActivePasses.filter((p) => p.id !== pass.id),
      currentUser: {
        ...this.state.currentUser,
        personal_remaining_seconds: nextPersonal,
      },
      members: this.state.members.map((m) =>
        m.userId === this.state.currentUser.id
          ? { ...m, personalRemainingSeconds: nextPersonal }
          : m
      ),
      group: nextGroup,
      sessionOrbs: [...this.state.sessionOrbs, newOrb],
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async useSafetyFloor(): Promise<{ ok: boolean; expiresAt?: string; grantedSeconds?: number; error?: string }> {
    const nowMs = Date.now();
    const today = getLocalDateString(new Date(nowMs), this.state.currentUser.timezone);
    const floorState = this.getSafetyFloorState(nowMs);

    if (floorState.status === 'active' && this.state.floorExpiresAt) {
      return {
        ok: true,
        expiresAt: this.state.floorExpiresAt,
        grantedSeconds: floorState.remainingSeconds,
      };
    }

    if (floorState.status === 'exhausted') {
      return { ok: false, error: '5-Minute Safety Floor already used today.' };
    }

    const bankSeconds = floorState.remainingSeconds;

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { data, error } = await client.rpc('use_safety_floor');
      if (error) return { ok: false, error: error.message };
      const parsed = data as { expires_at?: string; granted_seconds?: number } | null;
      const expiresAt =
        parsed?.expires_at ?? new Date(nowMs + bankSeconds * 1000).toISOString();
      this.emit({
        floorExpiresAt: expiresAt,
        currentUser: {
          ...this.state.currentUser,
          floor_used_date: today,
          floor_remaining_seconds: 0,
        },
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true, expiresAt, grantedSeconds: parsed?.granted_seconds ?? bankSeconds };
    }

    const expiresAt = new Date(nowMs + bankSeconds * 1000).toISOString();
    this.emit({
      floorExpiresAt: expiresAt,
      currentUser: {
        ...this.state.currentUser,
        floor_used_date: today,
        floor_remaining_seconds: 0,
      },
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true, expiresAt, grantedSeconds: bankSeconds };
  }

  async stopSafetyFloorEarly(): Promise<{ ok: boolean; remainingSeconds: number; error?: string }> {
    const nowMs = Date.now();
    const today = getLocalDateString(new Date(nowMs), this.state.currentUser.timezone);
    const expiresMs = this.state.floorExpiresAt ? Date.parse(this.state.floorExpiresAt) : NaN;
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      return { ok: false, remainingSeconds: 0, error: 'No active Safety Floor.' };
    }

    const remaining = Math.max(
      0,
      Math.min(GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS, Math.floor((expiresMs - nowMs) / 1000))
    );

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, remainingSeconds: 0, error: 'Supabase not configured.' };
      const { data, error } = await client.rpc('stop_safety_floor_early');
      if (error) return { ok: false, remainingSeconds: 0, error: error.message };
      const serverRem = (data as { remaining_seconds?: number } | null)?.remaining_seconds ?? remaining;
      this.emit({
        floorExpiresAt: null,
        currentUser: {
          ...this.state.currentUser,
          floor_used_date: today,
          floor_remaining_seconds: serverRem,
        },
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true, remainingSeconds: serverRem };
    }

    this.emit({
      floorExpiresAt: null,
      currentUser: {
        ...this.state.currentUser,
        floor_used_date: today,
        floor_remaining_seconds: remaining,
      },
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true, remainingSeconds: remaining };
  }

  async requestFocusUnlock(
    plannedSeconds: number,
    excuseType: UnlockExcuseType,
    excuseText: string | null
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.state.group) {
      return { ok: false, error: 'Focus Hours only apply inside a group.' };
    }
    const cleanText = excuseText?.trim().slice(0, GRAIN_BOUNDS.MAX_EXCUSE_CHARS) || null;
    const focusEnd = getActiveFocusWindowEnd(
      new Date(),
      this.state.group.timezone,
      this.state.group.group_focus_hours
    );
    const thirtyMinMs = Date.now() + GRAIN_BOUNDS.FOCUS_REQUEST_TTL_MS;
    const expiryMs = focusEnd ? Math.min(thirtyMinMs, focusEnd.getTime()) : thirtyMinMs;
    const expiresAtIso = new Date(expiryMs).toISOString();

    const excuseLabel =
      cleanText ??
      PRESET_EXCUSES.find((e) => e.id === excuseType)?.label ??
      'Focus Request';
    const minutes = Math.round(plannedSeconds / 60);
    const prompt = `${this.state.currentUser.display_name} asks for ${minutes}m during Focus Hours — "${excuseLabel}"`;

    return this.createVoteRequest('focus_unlock', 'FOCUS REQUEST', prompt, expiresAtIso, {
      planned_seconds: plannedSeconds,
      excuse_type: excuseType,
      excuse_text: cleanText,
    });
  }

  async sendChatMessage(text: string): Promise<{ ok: boolean; error?: string }> {
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed || !this.state.group) return { ok: false };

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.from('chat_events').insert({
        group_id: this.state.group.id,
        user_id: this.state.currentUser.id,
        event_type: 'message',
        payload: { text: trimmed },
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const msg: ChatEvent = {
      id: makeUuid(),
      group_id: this.state.group.id,
      user_id: this.state.currentUser.id,
      event_type: 'message',
      payload: { text: trimmed },
      created_at: new Date().toISOString(),
    };
    this.emit({ chatEvents: [...this.state.chatEvents, msg] });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async sendNote(
    recipientId: string,
    body: string,
    isAnonymous: boolean
  ): Promise<{ ok: boolean; error?: string }> {
    const trimmed = body.trim();
    if (!trimmed || trimmed.length > GRAIN_BOUNDS.MAX_NOTE_CHARS) {
      return { ok: false, error: 'Note must be 1–120 characters.' };
    }

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('add_user_note', {
        p_recipient_id: recipientId,
        p_body: trimmed,
        p_is_anonymous: recipientId === this.state.currentUser.id ? false : isAnonymous,
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    if (recipientId === this.state.currentUser.id) {
      if (this.state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES) {
        return {
          ok: false,
          error: CHAT_MICROCOPY.noteCapFull(this.state.currentUser.display_name),
        };
      }
      const newNote: UserNote = {
        id: makeUuid(),
        recipient_id: recipientId,
        sender_id: this.state.currentUser.id,
        sender_name: this.state.currentUser.display_name,
        is_anonymous: false,
        body: trimmed,
        created_at: new Date().toISOString(),
      };
      this.emit({ notes: [newNote, ...this.state.notes] });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }

    // Group member recipient in Demo mode: Maya has 3 notes, Leo has 4, Sam has 9/9 to demonstrate cap gracefully!
    const recipient = this.state.members.find((m) => m.userId === recipientId);
    if (recipientId === DEMO_IDS.SAM) {
      return {
        ok: false,
        error: CHAT_MICROCOPY.noteCapFull(recipient?.displayName ?? 'Member'),
      };
    }

    this.emit({
      actionBanner: `Sent ${isAnonymous ? 'anonymous ' : ''}note to ${recipient?.displayName ?? 'member'}!`,
    });
    return { ok: true };
  }

  async deleteNote(noteId: string): Promise<{ ok: boolean; error?: string }> {
    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('delete_user_note', { p_note_id: noteId });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    this.emit({ notes: this.state.notes.filter((n) => n.id !== noteId) });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async updateProfile(patch: {
    displayName?: string;
    orbColor?: string;
    avatarUrl?: string | null;
    toneMode?: ToneMode;
  }): Promise<{ ok: boolean; error?: string }> {
    const nextUser: GrainUser = {
      ...this.state.currentUser,
      display_name: patch.displayName?.trim() || this.state.currentUser.display_name,
      orb_color: patch.orbColor ?? this.state.currentUser.orb_color,
      avatar_url: patch.avatarUrl !== undefined ? patch.avatarUrl : this.state.currentUser.avatar_url,
      tone_mode: patch.toneMode ?? this.state.currentUser.tone_mode,
    };

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client
        .from('users')
        .update({
          display_name: nextUser.display_name,
          orb_color: nextUser.orb_color,
          avatar_url: nextUser.avatar_url,
          tone_mode: nextUser.tone_mode,
        })
        .eq('id', nextUser.id);
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    this.emit({
      currentUser: nextUser,
      members: this.state.members.map((m) =>
        m.userId === nextUser.id
          ? {
              ...m,
              displayName: nextUser.display_name,
              orbColor: nextUser.orb_color,
              avatarUrl: nextUser.avatar_url,
            }
          : m
      ),
      sessionOrbs: this.state.sessionOrbs.map((o) =>
        o.user_id === nextUser.id ? { ...o, orb_color: nextUser.orb_color } : o
      ),
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async addBlockedDomain(rawDomain: string): Promise<{ ok: boolean; error?: string }> {
    const domain = normalizeDomain(rawDomain);
    if (!domain) return { ok: false, error: 'Enter a valid domain like reddit.com' };
    if (this.state.privateSettings.blocked_domains.includes(domain)) {
      return { ok: false, error: `${domain} is already blocked.` };
    }

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('add_blocked_items', {
        p_domains: [domain],
        p_android_packages: [],
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    this.emit({
      privateSettings: {
        ...this.state.privateSettings,
        blocked_domains: [...this.state.privateSettings.blocked_domains, domain],
        updated_at: new Date().toISOString(),
      },
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async removeOrSwapBlockedDomain(domainToRemove: string): Promise<{ ok: boolean; error?: string; submittedVote?: boolean }> {
    const isSolo = !this.state.group || this.state.members.length <= 1;
    const hasCredit = this.state.privateSettings.unlocked_swap_credits > 0;

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const nextDomains = this.state.privateSettings.blocked_domains.filter((d) => d !== domainToRemove);
      if (isSolo) {
        const { error } = await client.rpc('update_solo_blocked_items', {
          p_domains: nextDomains,
          p_android_packages: this.state.privateSettings.blocked_android_packages,
        });
        if (error) return { ok: false, error: error.message };
        await this.refreshCloudState();
        return { ok: true };
      }
      if (hasCredit) {
        const { error } = await client.rpc('consume_app_swap', {
          p_domains: nextDomains,
          p_android_packages: this.state.privateSettings.blocked_android_packages,
        });
        if (error) return { ok: false, error: error.message };
        await this.refreshCloudState();
        return { ok: true };
      }
      const voteRes = await this.createVoteRequest(
        'app_swap',
        'APP SWAP',
        CHAT_MICROCOPY.appSwapPrompt(this.state.currentUser.display_name),
        null,
        { anonymous_swap: true }
      );
      return { ...voteRes, submittedVote: voteRes.ok };
    }

    if (isSolo || hasCredit) {
      this.emit({
        privateSettings: {
          ...this.state.privateSettings,
          blocked_domains: this.state.privateSettings.blocked_domains.filter((d) => d !== domainToRemove),
          unlocked_swap_credits: hasCredit
            ? Math.max(0, this.state.privateSettings.unlocked_swap_credits - 1)
            : 0,
          updated_at: new Date().toISOString(),
        },
        actionBanner: hasCredit ? 'Used 1 approved App Swap credit.' : 'Updated blocked domains.',
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }

    const voteRes = await this.createVoteRequest(
      'app_swap',
      'APP SWAP',
      CHAT_MICROCOPY.appSwapPrompt(this.state.currentUser.display_name),
      null,
      { anonymous_swap: true }
    );
    return { ...voteRes, submittedVote: voteRes.ok };
  }

  async updateDailyLimit(nextDailySeconds: number): Promise<{ ok: boolean; error?: string; pendingApproval?: boolean }> {
    const clamped = clampDailyLimitSeconds(nextDailySeconds);
    const current = this.state.currentUser.daily_limit_seconds;
    if (clamped === current) return { ok: true };
    const tightening = isTighteningPersonalLimit(current, clamped);

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      if (tightening || !this.state.group) {
        const { error } = await client.rpc('apply_tier1_tightening', {
          p_daily_limit_seconds: clamped,
        });
        if (error) return { ok: false, error: error.message };
        await this.refreshCloudState();
        return { ok: true };
      }
      const mins = Math.round(clamped / 60);
      const res = await this.createVoteRequest(
        'raise_personal_cap',
        'LIMIT CHANGE',
        `${this.state.currentUser.display_name} wants to raise their daily limit to ${mins}m`,
        null,
        { next_daily_limit_seconds: clamped }
      );
      return { ...res, pendingApproval: res.ok };
    }

    if (tightening) {
      const nextRemaining = Math.min(this.state.currentUser.personal_remaining_seconds, clamped);
      this.emit({
        currentUser: {
          ...this.state.currentUser,
          daily_limit_seconds: clamped,
          personal_remaining_seconds: nextRemaining,
        },
        members: this.state.members.map((m) =>
          m.userId === this.state.currentUser.id
            ? { ...m, dailyLimitSeconds: clamped, personalRemainingSeconds: nextRemaining }
            : m
        ),
        actionBanner: 'Daily limit lowered immediately.',
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }

    if (!this.state.group) {
      this.emit({
        currentUser: {
          ...this.state.currentUser,
          pending_daily_limit_seconds: clamped,
          pending_daily_limit_effective_monday: getMondayWeekStartDate(
            new Date(Date.now() + 7 * 86400_000),
            this.state.currentUser.timezone
          ),
        },
        actionBanner: 'Higher daily limit scheduled for next Monday.',
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true, pendingApproval: true };
    }

    const mins = Math.round(clamped / 60);
    const res = await this.createVoteRequest(
      'raise_personal_cap',
      'LIMIT CHANGE',
      `${this.state.currentUser.display_name} wants to raise their daily limit to ${mins}m`,
      null,
      { next_daily_limit_seconds: clamped }
    );
    return { ...res, pendingApproval: res.ok };
  }

  async updateGroupRules(next: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: FocusHourWindow[];
  }): Promise<{ ok: boolean; error?: string; submittedVote?: boolean }> {
    if (!this.state.group) return { ok: false, error: 'Not in a group.' };
    const tightening = isTighteningGroupChange(
      {
        groupCapPercent: this.state.group.group_cap_percent,
        weeklyRatchetPercent: this.state.group.weekly_ratchet_percent,
        focusHours: this.state.group.group_focus_hours,
      },
      next
    );

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      if (tightening) {
        const { error } = await client.rpc('apply_tier1_tightening', {
          p_group_cap_percent: next.groupCapPercent,
          p_weekly_ratchet_percent: next.weeklyRatchetPercent,
          p_group_focus_hours: next.focusHours,
        });
        if (error) return { ok: false, error: error.message };
        await this.refreshCloudState();
        return { ok: true };
      }
      const res = await this.createVoteRequest(
        'group_loosen',
        'GROUP RULE',
        `${this.state.currentUser.display_name} proposed loosening group rules (${next.groupCapPercent}% cap, ${next.weeklyRatchetPercent}% ratchet)`,
        null,
        next
      );
      return { ...res, submittedVote: res.ok };
    }

    if (tightening) {
      const nextWeeklyCap = computeGroupWeeklyCapSeconds(
        this.state.members.map((m) => m.dailyLimitSeconds),
        next.groupCapPercent
      );
      this.emit({
        group: {
          ...this.state.group,
          group_cap_percent: next.groupCapPercent,
          weekly_ratchet_percent: next.weeklyRatchetPercent,
          group_focus_hours: next.focusHours,
          group_weekly_cap_seconds: nextWeeklyCap,
          group_remaining_seconds: Math.min(this.state.group.group_remaining_seconds, nextWeeklyCap),
        },
        actionBanner: 'Group tightening applied immediately!',
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }

    const res = await this.createVoteRequest(
      'group_loosen',
      'GROUP RULE',
      `${this.state.currentUser.display_name} proposed loosening group rules (${next.groupCapPercent}% cap, ${next.weeklyRatchetPercent}% ratchet)`,
      null,
      next
    );
    return { ...res, submittedVote: res.ok };
  }

  async createGroup(params: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: FocusHourWindow[];
  }): Promise<{ ok: boolean; error?: string }> {
    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('create_group', {
        p_group_cap_percent: params.groupCapPercent,
        p_weekly_ratchet_percent: params.weeklyRatchetPercent,
        p_group_focus_hours: params.focusHours,
        p_timezone: getLocalTimezone(),
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const now = new Date();
    const tz = getLocalTimezone();
    const me: GroupMemberProfile = {
      userId: this.state.currentUser.id,
      displayName: this.state.currentUser.display_name,
      orbColor: this.state.currentUser.orb_color,
      avatarUrl: this.state.currentUser.avatar_url,
      personalStreak: this.state.currentUser.personal_streak,
      dailyLimitSeconds: this.state.currentUser.daily_limit_seconds,
      personalRemainingSeconds: this.state.currentUser.personal_remaining_seconds,
      joinedAt: now.toISOString(),
    };
    const weeklyCap = computeGroupWeeklyCapSeconds(
      [me.dailyLimitSeconds],
      params.groupCapPercent
    );
    const gid = makeUuid();
    const code = `GRAIN-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    this.emit({
      group: {
        id: gid,
        invite_code: code,
        timezone: tz,
        group_cap_percent: params.groupCapPercent,
        weekly_ratchet_percent: params.weeklyRatchetPercent,
        group_focus_hours: params.focusHours,
        group_weekly_cap_seconds: weeklyCap,
        group_remaining_seconds: weeklyCap,
        week_start_date: getMondayWeekStartDate(now, tz),
        group_streak: 0,
        solo_since_at: now.toISOString(),
        created_at: now.toISOString(),
      },
      members: [me],
      chatEvents: [
        {
          id: makeUuid(),
          group_id: gid,
          user_id: null,
          event_type: 'system_notice',
          payload: { text: CHAT_MICROCOPY.memberJoined(me.displayName) },
          created_at: now.toISOString(),
        },
      ],
      voteRequests: [],
      voteResponses: [],
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async joinGroup(inviteCode: string): Promise<{ ok: boolean; error?: string }> {
    const clean = inviteCode.trim().toUpperCase();
    if (!clean) return { ok: false, error: 'Enter an invite code.' };

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('join_group', { p_invite_code: clean });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    // Re-join Maya/Leo/Sam demo group
    const demo = createInitialDemoState();
    this.emit({
      group: { ...demo.group!, invite_code: clean },
      members: demo.members,
      chatEvents: [
        ...demo.chatEvents,
        {
          id: makeUuid(),
          group_id: demo.group!.id,
          user_id: null,
          event_type: 'system_notice',
          payload: { text: CHAT_MICROCOPY.memberJoined(this.state.currentUser.display_name) },
          created_at: new Date().toISOString(),
        },
      ],
      voteRequests: demo.voteRequests,
      voteResponses: demo.voteResponses,
      sessionOrbs: demo.sessionOrbs,
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async requestLeaveGroup(): Promise<{ ok: boolean; error?: string }> {
    if (!this.state.group) return { ok: false, error: 'Not in a group.' };
    if (this.state.members.length <= 1) {
      this.emit({
        group: null,
        members: [],
        chatEvents: [],
        voteRequests: [],
        voteResponses: [],
        actionBanner: 'Left solo group.',
      });
      await this.persistDemoAndSyncDnr();
      return { ok: true };
    }

    return this.createVoteRequest(
      'leave_group',
      'LEAVE REQUEST',
      `${this.state.currentUser.display_name} wants to leave the group.`,
      new Date(Date.now() + GRAIN_BOUNDS.LEAVE_INACTIVITY_DAYS * 86_400_000).toISOString(),
      {}
    );
  }

  private async createVoteRequest(
    actionType: VoteRequest['action_type'],
    categoryTag: string,
    prompt: string,
    expiresAt: string | null,
    payload: Record<string, unknown>
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.state.group) return { ok: false, error: 'No group active.' };

    const check = canCreateVoteRequest(actionType, this.state.voteRequests);
    if (!check.allowed) {
      return { ok: false, error: check.reason };
    }

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('create_vote_request', {
        p_action_type: actionType,
        p_payload: { ...payload, categoryTag, prompt },
        p_expires_at: expiresAt,
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const reqId = makeUuid();
    const nowIso = new Date().toISOString();
    const n = this.state.members.length;
    const req: VoteRequest = {
      id: reqId,
      group_id: this.state.group.id,
      requester_id: this.state.currentUser.id,
      tier: getVoteTier(actionType),
      action_type: actionType,
      payload: { ...payload, categoryTag, prompt },
      status: 'pending',
      required_approvals: getRequiredApprovals(actionType, n),
      expires_at: expiresAt,
      created_at: nowIso,
    };

    const autoApprove: VoteResponse = {
      request_id: reqId,
      voter_id: this.state.currentUser.id,
      decision: 'approve',
      created_at: nowIso,
    };

    const chatCard: ChatEvent = {
      id: makeUuid(),
      group_id: this.state.group.id,
      user_id: this.state.currentUser.id,
      event_type: 'vote_card',
      payload: {
        requestId: reqId,
        categoryTag,
        prompt,
      },
      created_at: nowIso,
    };

    this.emit({
      voteRequests: [...this.state.voteRequests, req],
      voteResponses: [...this.state.voteResponses, autoApprove],
      chatEvents: [...this.state.chatEvents, chatCard],
      actionBanner: 'Request posted to Group Chat.',
    });
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async castVote(
    requestId: string,
    decision: VoteDecision,
    overrideVoterId?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const voterId = overrideVoterId ?? this.state.currentUser.id;
    const req = this.state.voteRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'Vote request not found.' };

    if (this.state.mode === 'cloud') {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Supabase not configured.' };
      const { error } = await client.rpc('cast_vote', {
        p_request_id: requestId,
        p_decision: decision,
      });
      if (error) return { ok: false, error: error.message };
      await this.refreshCloudState();
      return { ok: true };
    }

    const nextResponses = [
      ...this.state.voteResponses.filter(
        (r) => !(r.request_id === requestId && r.voter_id === voterId)
      ),
      {
        request_id: requestId,
        voter_id: voterId,
        decision,
        created_at: new Date().toISOString(),
      },
    ];

    const reqResponses = nextResponses.filter((r) => r.request_id === requestId);
    const evalResult = evaluateVoteStatus(req, reqResponses, this.state.members.length);

    let nextRequests = this.state.voteRequests.map((r) =>
      r.id === requestId ? { ...r, status: evalResult.status } : r
    );

    let nextStatePatch: Partial<GrainAppState> = {
      voteRequests: nextRequests,
      voteResponses: nextResponses,
    };

    if (evalResult.status === 'approved') {
      if (req.action_type === 'app_swap' && req.requester_id === this.state.currentUser.id) {
        nextStatePatch.privateSettings = {
          ...this.state.privateSettings,
          unlocked_swap_credits: this.state.privateSettings.unlocked_swap_credits + 1,
        };
      } else if (
        req.action_type === 'raise_personal_cap' &&
        req.requester_id === this.state.currentUser.id &&
        typeof req.payload.next_daily_limit_seconds === 'number'
      ) {
        const nextLimit = clampDailyLimitSeconds(req.payload.next_daily_limit_seconds);
        nextStatePatch.currentUser = {
          ...this.state.currentUser,
          daily_limit_seconds: nextLimit,
        };
      } else if (req.action_type === 'group_loosen' && this.state.group) {
        const capPct =
          typeof req.payload.groupCapPercent === 'number'
            ? req.payload.groupCapPercent
            : this.state.group.group_cap_percent;
        const rPct =
          typeof req.payload.weeklyRatchetPercent === 'number'
            ? req.payload.weeklyRatchetPercent
            : this.state.group.weekly_ratchet_percent;
        const fh = Array.isArray(req.payload.focusHours)
          ? (req.payload.focusHours as FocusHourWindow[])
          : this.state.group.group_focus_hours;
        nextStatePatch.group = {
          ...this.state.group,
          group_cap_percent: capPct,
          weekly_ratchet_percent: rPct,
          group_focus_hours: fh,
          group_weekly_cap_seconds: computeGroupWeeklyCapSeconds(
            this.state.members.map((m) => m.dailyLimitSeconds),
            capPct
          ),
        };
      } else if (req.action_type === 'leave_group' && req.requester_id === this.state.currentUser.id) {
        nextStatePatch = {
          ...nextStatePatch,
          group: null,
          members: [],
          chatEvents: [],
          voteRequests: [],
          voteResponses: [],
          actionBanner: 'Leave request approved.',
        };
      } else if (
        req.action_type === 'focus_unlock' &&
        req.requester_id === this.state.currentUser.id &&
        typeof req.payload.planned_seconds === 'number'
      ) {
        this.emit(nextStatePatch);
        await this.startPass(
          req.payload.planned_seconds,
          (req.payload.excuse_type as UnlockExcuseType) ?? 'focus_custom',
          typeof req.payload.excuse_text === 'string' ? req.payload.excuse_text : null
        );
        return { ok: true };
      }
    }

    this.emit(nextStatePatch);
    await this.persistDemoAndSyncDnr();
    return { ok: true };
  }

  async resetDemoState(): Promise<void> {
    if (this.state.mode !== 'demo') return;
    this.state = createInitialDemoState();
    this.emit({});
    await this.persistDemoAndSyncDnr();
  }

  async setDemoPreviewFlags(opts: {
    onboardingCompleted?: boolean;
    soloMode?: boolean;
    toneMode?: ToneMode;
  }): Promise<void> {
    if (this.state.mode !== 'demo') return;
    const base = createInitialDemoState();
    const nextUser = opts.toneMode
      ? { ...this.state.currentUser, tone_mode: opts.toneMode }
      : this.state.currentUser;

    if (opts.soloMode === true) {
      this.emit({
        currentUser: nextUser,
        onboardingCompleted: opts.onboardingCompleted ?? this.state.onboardingCompleted,
        isReplayingOnboarding: false,
        group: null,
        members: [],
        chatEvents: [],
        voteRequests: [],
        voteResponses: [],
      });
    } else if (opts.soloMode === false && !this.state.group) {
      this.emit({
        currentUser: nextUser,
        onboardingCompleted: opts.onboardingCompleted ?? this.state.onboardingCompleted,
        isReplayingOnboarding: false,
        group: base.group,
        members: base.members,
        sessionOrbs: base.sessionOrbs,
        chatEvents: base.chatEvents,
        voteRequests: base.voteRequests,
        voteResponses: base.voteResponses,
      });
    } else {
      this.emit({
        currentUser: nextUser,
        onboardingCompleted: opts.onboardingCompleted ?? this.state.onboardingCompleted,
        isReplayingOnboarding: false,
      });
    }
    await this.persistDemoAndSyncDnr();
  }
}

export const grainStore = new GrainStore();

export function useGrainStore(): GrainAppState {
  const state = useSyncExternalStore(
    grainStore.subscribe,
    grainStore.getSnapshot,
    grainStore.getSnapshot
  );

  useEffect(() => {
    void grainStore.init();
  }, []);

  return state;
}
