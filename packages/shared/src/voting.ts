import { GRAIN_BOUNDS } from './constants';
import type {
  FocusHourWindow,
  VoteActionType,
  VoteRequest,
  VoteResponse,
  VoteStatus,
} from './schemas';

export function majorityThreshold(memberCount: number): number {
  const n = Math.max(1, Math.floor(memberCount));
  return Math.floor(n / 2) + 1;
}

export function getRequiredApprovals(
  actionType: VoteActionType,
  memberCount: number
): number {
  switch (actionType) {
    case 'focus_unlock':
    case 'app_swap':
    case 'raise_personal_cap':
      return 1;
    case 'group_loosen':
    case 'leave_group':
      return majorityThreshold(memberCount);
  }
}

export function getVoteTier(actionType: VoteActionType): 2 | 3 {
  switch (actionType) {
    case 'focus_unlock':
    case 'app_swap':
    case 'raise_personal_cap':
      return 2;
    case 'group_loosen':
    case 'leave_group':
      return 3;
  }
}

export interface VoteEvaluation {
  status: VoteStatus;
  yesCount: number;
  noCount: number;
  requiredApprovals: number;
  nonRequesterResponseCount: number;
}

export function evaluateVoteStatus(
  request: Pick<
    VoteRequest,
    'action_type' | 'requester_id' | 'status' | 'expires_at' | 'created_at'
  >,
  responses: readonly Pick<VoteResponse, 'voter_id' | 'decision'>[],
  memberCount: number,
  nowIso: string = new Date().toISOString()
): VoteEvaluation {
  const tier = getVoteTier(request.action_type);
  const n = Math.max(1, Math.floor(memberCount));
  const nowMs = Date.parse(nowIso);

  // Deduplicate by voter_id; requester always counts as an automatic 'approve' for Tier 3.
  const responseByVoter = new Map<string, 'approve' | 'reject'>();
  for (const r of responses) {
    responseByVoter.set(r.voter_id, r.decision);
  }

  let nonRequesterApprovals = 0;
  let nonRequesterRejections = 0;
  for (const [voterId, decision] of responseByVoter.entries()) {
    if (voterId === request.requester_id) continue;
    if (decision === 'approve') nonRequesterApprovals += 1;
    else nonRequesterRejections += 1;
  }
  const nonRequesterResponseCount = nonRequesterApprovals + nonRequesterRejections;

  if (tier === 2) {
    const required = 1;
    const yesCount = nonRequesterApprovals;
    const noCount = nonRequesterRejections;

    if (request.status === 'approved' || request.status === 'rejected' || request.status === 'auto_completed') {
      return {
        status: request.status,
        yesCount,
        noCount,
        requiredApprovals: required,
        nonRequesterResponseCount,
      };
    }

    if (yesCount >= 1 || n === 1) {
      return {
        status: 'approved',
        yesCount: Math.max(1, yesCount),
        noCount,
        requiredApprovals: required,
        nonRequesterResponseCount,
      };
    }

    if (request.expires_at && Number.isFinite(nowMs) && nowMs >= Date.parse(request.expires_at)) {
      return {
        status: 'rejected',
        yesCount,
        noCount,
        requiredApprovals: required,
        nonRequesterResponseCount,
      };
    }

    // If every other member explicitly rejected a Tier 2 request, reject it.
    if (noCount >= Math.max(1, n - 1)) {
      return {
        status: 'rejected',
        yesCount,
        noCount,
        requiredApprovals: required,
        nonRequesterResponseCount,
      };
    }

    return {
      status: 'pending',
      yesCount,
      noCount,
      requiredApprovals: required,
      nonRequesterResponseCount,
    };
  }

  // Tier 3: Majority (⌊N/2⌋ + 1), requester automatically counts as 1 'approve'.
  const required = majorityThreshold(n);
  const yesCount = 1 + nonRequesterApprovals;
  const noCount = nonRequesterRejections;

  if (request.status === 'approved' || request.status === 'rejected' || request.status === 'auto_completed') {
    return {
      status: request.status,
      yesCount,
      noCount,
      requiredApprovals: required,
      nonRequesterResponseCount,
    };
  }

  if (yesCount >= required) {
    return {
      status: 'approved',
      yesCount,
      noCount,
      requiredApprovals: required,
      nonRequesterResponseCount,
    };
  }

  // Impossible to reach majority once rejections exceed (N - required)
  if (noCount > n - required) {
    return {
      status: 'rejected',
      yesCount,
      noCount,
      requiredApprovals: required,
      nonRequesterResponseCount,
    };
  }

  // Leave-group 7-day dead-group fallback:
  // ONLY if zero non-requester responses (neither approve nor reject) after 7 days.
  if (request.action_type === 'leave_group' && nonRequesterResponseCount === 0) {
    const createdMs = Date.parse(request.created_at);
    const fallbackMs = createdMs + GRAIN_BOUNDS.LEAVE_INACTIVITY_DAYS * 86_400_000;
    const expiryMs = request.expires_at ? Date.parse(request.expires_at) : fallbackMs;
    if (Number.isFinite(nowMs) && nowMs >= expiryMs) {
      return {
        status: 'auto_completed',
        yesCount,
        noCount,
        requiredApprovals: required,
        nonRequesterResponseCount,
      };
    }
  }

  return {
    status: 'pending',
    yesCount,
    noCount,
    requiredApprovals: required,
    nonRequesterResponseCount,
  };
}

export function canCreateVoteRequest(
  actionType: VoteActionType,
  openRequests: readonly Pick<VoteRequest, 'action_type' | 'status'>[]
): { allowed: boolean; reason?: string } {
  if (
    actionType === 'leave_group' &&
    openRequests.some((r) => r.action_type === 'leave_group' && r.status === 'pending')
  ) {
    return {
      allowed: false,
      reason: 'Only one group membership vote can be open at a time.',
    };
  }
  return { allowed: true };
}

export function isTighteningPersonalLimit(
  currentDailySeconds: number,
  nextDailySeconds: number
): boolean {
  return nextDailySeconds <= currentDailySeconds;
}

export function isTighteningGroupChange(
  current: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: readonly FocusHourWindow[];
  },
  next: {
    groupCapPercent: number;
    weeklyRatchetPercent: number;
    focusHours: readonly FocusHourWindow[];
  }
): boolean {
  if (next.groupCapPercent > current.groupCapPercent) return false;
  if (next.weeklyRatchetPercent < current.weeklyRatchetPercent) return false;
  // Every previously scheduled window must still be present unmodified (only adding windows is Tier 1)
  const serializedNext = new Set(next.focusHours.map((w) => JSON.stringify(w)));
  for (const prev of current.focusHours) {
    if (!serializedNext.has(JSON.stringify(prev))) {
      return false;
    }
  }
  return true;
}
