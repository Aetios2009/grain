import { describe, expect, it } from 'vitest';
import {
  canCreateVoteRequest,
  evaluateVoteStatus,
  getRequiredApprovals,
  isTighteningGroupChange,
  majorityThreshold,
} from '../src/voting';
import type { VoteRequest } from '../src/schemas';

describe('admin-free 3-tier voting & ⌊N/2⌋ + 1 math', () => {
  it('computes ⌊N/2⌋ + 1 majority threshold for N = 1..10', () => {
    expect(majorityThreshold(1)).toBe(1);
    expect(majorityThreshold(2)).toBe(2);
    expect(majorityThreshold(3)).toBe(2);
    expect(majorityThreshold(4)).toBe(3);
    expect(majorityThreshold(5)).toBe(3);
    expect(majorityThreshold(6)).toBe(4);
    expect(majorityThreshold(7)).toBe(4);
    expect(majorityThreshold(8)).toBe(5);
    expect(majorityThreshold(9)).toBe(5);
    expect(majorityThreshold(10)).toBe(6);
  });

  it('resolves Tier 2 requests on 1 non-requester approval and expires Focus-Hour requests at 30m', () => {
    const req: Pick<VoteRequest, 'action_type' | 'requester_id' | 'status' | 'expires_at' | 'created_at'> = {
      action_type: 'focus_unlock',
      requester_id: 'u1',
      status: 'pending',
      created_at: '2026-12-03T10:00:00.000Z',
      expires_at: '2026-12-03T10:30:00.000Z',
    };

    expect(getRequiredApprovals('focus_unlock', 5)).toBe(1);
    expect(
      evaluateVoteStatus(req, [{ voter_id: 'u1', decision: 'approve' }], 5, '2026-12-03T10:05:00.000Z').status
    ).toBe('pending');

    expect(
      evaluateVoteStatus(
        req,
        [
          { voter_id: 'u1', decision: 'approve' },
          { voter_id: 'u2', decision: 'approve' },
        ],
        5,
        '2026-12-03T10:05:00.000Z'
      ).status
    ).toBe('approved');

    // Past 30m expiry -> rejected
    expect(
      evaluateVoteStatus(req, [{ voter_id: 'u1', decision: 'approve' }], 5, '2026-12-03T10:31:00.000Z').status
    ).toBe('rejected');
  });

  it('counts requester as automatic Yes in Tier 3 and handles dynamic N recalculation', () => {
    const req: Pick<VoteRequest, 'action_type' | 'requester_id' | 'status' | 'expires_at' | 'created_at'> = {
      action_type: 'group_loosen',
      requester_id: 'u1',
      status: 'pending',
      created_at: '2026-12-03T10:00:00.000Z',
      expires_at: null,
    };

    // N=4 -> threshold 3. Requester + 1 yes = 2 (pending)
    const evalN4 = evaluateVoteStatus(
      req,
      [
        { voter_id: 'u1', decision: 'approve' },
        { voter_id: 'u2', decision: 'approve' },
      ],
      4
    );
    expect(evalN4.status).toBe('pending');
    expect(evalN4.requiredApprovals).toBe(3);

    // If 1 member uninstalls/leaves so N becomes 3 -> threshold drops to 2 -> immediately approved!
    const evalN3 = evaluateVoteStatus(
      req,
      [
        { voter_id: 'u1', decision: 'approve' },
        { voter_id: 'u2', decision: 'approve' },
      ],
      3
    );
    expect(evalN3.status).toBe('approved');
    expect(evalN3.requiredApprovals).toBe(2);
  });

  it('blocks 7-day auto-leave when explicitly rejected, and auto-completes only with 0 responses', () => {
    const leaveReq: Pick<VoteRequest, 'action_type' | 'requester_id' | 'status' | 'expires_at' | 'created_at'> = {
      action_type: 'leave_group',
      requester_id: 'u1',
      status: 'pending',
      created_at: '2026-12-01T00:00:00.000Z',
      expires_at: '2026-12-08T00:00:00.000Z',
    };

    // N=2: threshold=2. u2 rejects -> majority impossible -> rejected (never auto-leaves!)
    const rejectedEval = evaluateVoteStatus(
      leaveReq,
      [
        { voter_id: 'u1', decision: 'approve' },
        { voter_id: 'u2', decision: 'reject' },
      ],
      2,
      '2026-12-10T00:00:00.000Z'
    );
    expect(rejectedEval.status).toBe('rejected');

    // Zero non-requester responses before 7 days -> pending
    expect(
      evaluateVoteStatus(leaveReq, [{ voter_id: 'u1', decision: 'approve' }], 3, '2026-12-05T00:00:00.000Z').status
    ).toBe('pending');

    // Zero non-requester responses after 7 days -> auto_completed
    expect(
      evaluateVoteStatus(leaveReq, [{ voter_id: 'u1', decision: 'approve' }], 3, '2026-12-08T00:00:01.000Z').status
    ).toBe('auto_completed');
  });

  it('enforces max 1 concurrent membership vote and Tier 1 tightening rules', () => {
    expect(
      canCreateVoteRequest('leave_group', [{ action_type: 'leave_group', status: 'pending' }]).allowed
    ).toBe(false);
    expect(
      canCreateVoteRequest('group_loosen', [{ action_type: 'leave_group', status: 'pending' }]).allowed
    ).toBe(true);

    const w1 = { id: 'w1', weekdays: [1, 2, 3, 4, 5], startMinutes: 540, endMinutes: 1020 };
    const w2 = { id: 'w2', weekdays: [6], startMinutes: 600, endMinutes: 900 };
    expect(
      isTighteningGroupChange(
        { groupCapPercent: 70, weeklyRatchetPercent: 10, focusHours: [w1] },
        { groupCapPercent: 60, weeklyRatchetPercent: 15, focusHours: [w1, w2] }
      )
    ).toBe(true);
    expect(
      isTighteningGroupChange(
        { groupCapPercent: 70, weeklyRatchetPercent: 10, focusHours: [w1] },
        { groupCapPercent: 75, weeklyRatchetPercent: 10, focusHours: [w1] }
      )
    ).toBe(false);
    expect(
      isTighteningGroupChange(
        { groupCapPercent: 70, weeklyRatchetPercent: 10, focusHours: [w1] },
        { groupCapPercent: 70, weeklyRatchetPercent: 10, focusHours: [] }
      )
    ).toBe(false);
  });
});
