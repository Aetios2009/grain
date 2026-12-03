import {
  CHAT_MICROCOPY,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  formatDurationPill,
} from '@grain/shared';
import { X } from 'lucide-react';
import { useState } from 'react';
import { grainStore, type GrainAppState, type GroupMemberProfile } from '../lib/grainStore';
import { GroupSoloView } from './GroupSoloView';
import { MemberAvatar } from './MemberAvatar';
import { SandClockCanvas } from './SandClockCanvas';

interface TabGroupClockProps {
  state: GrainAppState;
  onOpenUnlockSheet: (mode: 'unlock' | 'focus_request') => void;
}

export function TabGroupClock({ state, onOpenUnlockSheet }: TabGroupClockProps) {
  const [inspectingMember, setInspectingMember] = useState<GroupMemberProfile | null>(null);
  const [noteBody, setNoteBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [noteStatus, setNoteStatus] = useState<{ kind: 'error' | 'ok'; text: string } | null>(
    null
  );
  const [holdState, setHoldState] = useState<{ holding: boolean; sec: number }>({
    holding: false,
    sec: 10,
  });

  if (!state.group) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <header className="grain-header-row">
          <h1 className="grain-title">GROUP CLOCK</h1>
          <span
            className="grain-tilted-sticker"
            style={{ backgroundColor: GRAIN_COLORS.surfaceMuted }}
          >
            SOLO
          </span>
        </header>
        <GroupSoloView />
      </div>
    );
  }

  const otherMembers = state.members.filter((m) => m.userId !== state.currentUser.id);
  const anyLivePass = state.groupActivePasses.some(
    (p) => p.status === 'active' && Date.parse(p.expires_at) > Date.now()
  );
  const groupOrbs = grainStore.getGroupWeeklyOrbs();
  const { personalRemaining, groupRemaining, inFocusHours } =
    grainStore.getRemainingSecondsSnapshot();
  const effectiveRemaining =
    groupRemaining !== null ? Math.min(personalRemaining, groupRemaining) : personalRemaining;
  const isOutOfSand = effectiveRemaining < 60;
  const canHold = !state.activePass && !isOutOfSand && !inFocusHours;

  async function handleSendNote() {
    if (!inspectingMember) return;
    setNoteStatus(null);
    const res = await grainStore.sendNote(inspectingMember.userId, noteBody, isAnonymous);
    if (!res.ok) {
      setNoteStatus({
        kind: 'error',
        text: res.error ?? CHAT_MICROCOPY.noteCapFull(inspectingMember.displayName),
      });
      return;
    }
    setNoteBody('');
    setNoteStatus({
      kind: 'ok',
      text: `Note added to ${inspectingMember.displayName}'s block pool!`,
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      {/* Header: GROUP CLOCK + tilted LIVE sticker */}
      <header className="grain-header-row">
        <div className="grain-header-left">
          <h1 className="grain-title">GROUP CLOCK</h1>
          {anyLivePass && (
            <span
              className="grain-tilted-sticker"
              style={{ backgroundColor: GRAIN_COLORS.tangerine }}
            >
              LIVE
            </span>
          )}
        </div>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            fontWeight: 800,
            color: GRAIN_COLORS.mutedText,
          }}
        >
          {state.members.length} MEMBERS
        </span>
      </header>

      {/* Top Member Avatar Strip (other group members only) */}
      {otherMembers.length > 0 ? (
        <div
          style={{
            display: 'flex',
            gap: 12,
            overflowX: 'auto',
            padding: '2px 2px 4px',
            flexShrink: 0,
          }}
        >
          {otherMembers.map((member) => (
            <MemberAvatar
              key={member.userId}
              name={member.displayName}
              orbColor={member.orbColor}
              avatarUrl={member.avatarUrl}
              size={44}
              showNamePill
              onClick={() => {
                setInspectingMember(member);
                setNoteBody('');
                setNoteStatus(null);
              }}
              title={`Inspect ${member.displayName}`}
              testId={`member-avatar-${member.displayName.toLowerCase()}`}
            />
          ))}
        </div>
      ) : (
        <div className="grain-card-compact" style={{ fontSize: 12, fontWeight: 700 }}>
          Share invite code{' '}
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>
            {state.group.invite_code}
          </span>{' '}
          in Settings so friends appear here.
        </div>
      )}

      {/* Main Unboxed Group Weekly Sand Clock */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        <SandClockCanvas
          remainingSeconds={state.group.group_remaining_seconds}
          capSeconds={state.group.group_weekly_cap_seconds}
          sandColor={GRAIN_COLORS.tangerine}
          sessions={groupOrbs}
          isPassActive={anyLivePass}
          interactive={canHold}
          width={220}
          height={272}
          onHoldStateChange={(holding, sec) => setHoldState({ holding, sec })}
          onUnlockReady={() => onOpenUnlockSheet('unlock')}
        />

        <div
          className="grain-pill-readout tabular-nums"
          style={{
            backgroundColor: holdState.holding
              ? GRAIN_COLORS.tangerine
              : isOutOfSand
                ? GRAIN_COLORS.surfaceMuted
                : GRAIN_COLORS.acidSky,
          }}
        >
          {holdState.holding
            ? `${holdState.sec.toFixed(1)}s`
            : formatDurationPill(state.group.group_remaining_seconds, 'LEFT')}
        </div>

        {isOutOfSand ? (
          <div
            style={{
              background: GRAIN_COLORS.surfaceMuted,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 12,
              padding: '6px 12px',
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            {groupRemaining !== null && groupRemaining < 60
              ? 'OUT OF GROUP SAND — MONDAY 00:00'
              : 'OUT OF PERSONAL SAND — RESETS AT 00:00'}
          </div>
        ) : inFocusHours ? (
          <button
            type="button"
            className="grain-btn grain-btn-sky grain-btn-sm"
            onClick={() => onOpenUnlockSheet('focus_request')}
          >
            FOCUS HOURS — REQUEST TIME
          </button>
        ) : (
          <p className="grain-subtitle">TAP ANY ORB TO INSPECT • HOLD CLOCK 10s</p>
        )}
      </div>

      {/* Member Inspection Sheet */}
      {inspectingMember && (
        <div
          className="grain-sheet-backdrop"
          onClick={() => setInspectingMember(null)}
        >
          <div className="grain-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grain-header-row" style={{ marginBottom: 12 }}>
              <div className="grain-header-left">
                <MemberAvatar
                  name={inspectingMember.displayName}
                  orbColor={inspectingMember.orbColor}
                  avatarUrl={inspectingMember.avatarUrl}
                  size={44}
                />
                <div>
                  <h2 className="grain-title" style={{ fontSize: 22 }}>
                    {inspectingMember.displayName}
                  </h2>
                  <span
                    style={{
                      display: 'inline-block',
                      marginTop: 2,
                      background: GRAIN_COLORS.marigold,
                      border: `1.5px solid ${GRAIN_COLORS.ink}`,
                      borderRadius: 9999,
                      padding: '2px 8px',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {inspectingMember.personalStreak} DAY STREAK 🔥
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="grain-btn grain-btn-ivory grain-btn-sm"
                onClick={() => setInspectingMember(null)}
                aria-label="Close member sheet"
              >
                <X size={16} strokeWidth={2.5} />
              </button>
            </div>

            {/* Member's Read-Only Personal Daily Sand Clock */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                marginBottom: 12,
              }}
            >
              <SandClockCanvas
                remainingSeconds={inspectingMember.personalRemainingSeconds}
                capSeconds={inspectingMember.dailyLimitSeconds}
                sandColor={inspectingMember.orbColor}
                sessions={grainStore.getMemberOrbsToday(inspectingMember.userId)}
                interactive={false}
                width={154}
                height={196}
              />
              <span
                className="grain-pill-readout tabular-nums"
                style={{ fontSize: 14, padding: '5px 12px' }}
              >
                {formatDurationPill(inspectingMember.personalRemainingSeconds, 'LEFT TODAY')}
              </span>
            </div>

            {/* Send Block-Screen Note Composer (120 chars max + Signed/Anonymous) */}
            <div className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase' }}>
                  SEND BLOCK-SCREEN NOTE
                </span>
                <span
                  className="tabular-nums"
                  style={{ fontSize: 11, fontWeight: 700, color: GRAIN_COLORS.mutedText }}
                >
                  {noteBody.length}/{GRAIN_BOUNDS.MAX_NOTE_CHARS}
                </span>
              </div>

              <textarea
                rows={2}
                maxLength={GRAIN_BOUNDS.MAX_NOTE_CHARS}
                className="grain-input"
                placeholder={`Leave a note for ${inspectingMember.displayName}'s block screen...`}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value.slice(0, GRAIN_BOUNDS.MAX_NOTE_CHARS))}
                style={{ resize: 'none' }}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <button
                  type="button"
                  className="grain-btn grain-btn-ivory grain-btn-sm"
                  onClick={() => setIsAnonymous((v) => !v)}
                >
                  {isAnonymous ? '— Anonymous' : `— ${state.currentUser.display_name}`}
                </button>
                <button
                  type="button"
                  className="grain-btn grain-btn-tangerine grain-btn-sm"
                  disabled={!noteBody.trim()}
                  onClick={handleSendNote}
                >
                  SEND NOTE
                </button>
              </div>

              {noteStatus && (
                <p
                  className={
                    noteStatus.kind === 'error' ? 'grain-inline-error' : 'grain-inline-info'
                  }
                >
                  {noteStatus.text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
