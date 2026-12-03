import {
  CHAT_MICROCOPY,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  formatCountdown,
  formatDurationPill,
} from '@grain/shared';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { grainStore, type GrainAppState, type GroupMemberProfile } from '../lib/grainStore';
import { GroupSoloView } from './GroupSoloView';
import { MemberAvatar } from './MemberAvatar';
import { SandClockCanvas } from './SandClockCanvas';

interface TabGroupClockProps {
  state: GrainAppState;
  onOpenUnlockSheet: (mode: 'unlock' | 'focus_request') => void;
  onOpenGroupSettings: () => void;
}

export function TabGroupClock({
  state,
  onOpenUnlockSheet,
  onOpenGroupSettings,
}: TabGroupClockProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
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

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const floorState = grainStore.getSafetyFloorState(nowMs);
  const isFloorActive = floorState.status === 'active';

  useEffect(() => {
    if (state.floorExpiresAt && Date.parse(state.floorExpiresAt) <= nowMs) {
      void grainStore.finalizeExpiredPassIfNeeded();
    }
  }, [state.floorExpiresAt, nowMs]);

  useEffect(() => {
    if (!inspectingMember) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setInspectingMember(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectingMember]);

  if (!state.group) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <header className="grain-header-row">
          <div className="grain-title-wrap">
            <h1 className="grain-title">GROUP CLOCK</h1>
            <span
              className="grain-tilted-sticker"
              style={{ backgroundColor: GRAIN_COLORS.surfaceMuted }}
            >
              SOLO
            </span>
          </div>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            style={{ padding: '7px 9px' }}
            onClick={onOpenGroupSettings}
            title="Group Settings"
            data-testid="group-settings-trigger"
          >
            <SlidersHorizontal size={16} strokeWidth={2.5} />
          </button>
        </header>
        <GroupSoloView />
      </div>
    );
  }

  const otherMembers = state.members.filter((m) => m.userId !== state.currentUser.id);
  const anyLivePass = state.groupActivePasses.some(
    (p) => p.status === 'active' && Date.parse(p.expires_at) > nowMs
  );
  const groupOrbs = grainStore.getGroupWeeklyOrbs();
  const { personalRemaining, groupRemaining, inFocusHours } =
    grainStore.getRemainingSecondsSnapshot();
  const effectiveRemaining =
    groupRemaining !== null ? Math.min(personalRemaining, groupRemaining) : personalRemaining;
  const isOutOfSand = effectiveRemaining < 60;
  const canHold = !state.activePass && !isFloorActive && !isOutOfSand && !inFocusHours;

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
      {/* Mockup Header: Centered GROUP CLOCK + tilted overlapping LIVE sticker + Group Settings icon */}
      <header className="grain-header-row" style={{ position: 'relative' }}>
        <div style={{ width: 34, flexShrink: 0 }} aria-hidden="true" />
        <div className="grain-title-wrap">
          <h1 className="grain-title">GROUP CLOCK</h1>
          {(anyLivePass || isFloorActive) && (
            <span
              className="grain-tilted-sticker"
              style={{
                backgroundColor: isFloorActive ? GRAIN_COLORS.marigold : GRAIN_COLORS.tangerine,
                color: isFloorActive ? GRAIN_COLORS.ink : GRAIN_COLORS.canvasCream,
              }}
            >
              {isFloorActive ? 'FLOOR' : 'LIVE'}
            </span>
          )}
        </div>
        <button
          type="button"
          className="grain-btn grain-btn-ivory grain-btn-sm"
          style={{ width: 34, height: 34, padding: 0, flexShrink: 0 }}
          onClick={onOpenGroupSettings}
          title="Open Group Settings"
          data-testid="group-settings-trigger"
        >
          <SlidersHorizontal size={16} strokeWidth={2.6} />
        </button>
      </header>

      {/* Top Member Avatar Strip (Illustrated square cards + colored name pills matching mockup) */}
      {otherMembers.length > 0 ? (
        <div
          style={{
            display: 'flex',
            justifyContent: otherMembers.length <= 4 ? 'space-between' : 'flex-start',
            gap: 8,
            overflowX: 'auto',
            padding: '2px 4px 4px',
            flexShrink: 0,
          }}
        >
          {otherMembers.map((member) => (
            <MemberAvatar
              key={member.userId}
              name={member.displayName}
              orbColor={member.orbColor}
              avatarUrl={member.avatarUrl}
              size={64}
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
          in Group Settings so friends appear here.
        </div>
      )}

      {/* Active / Paused 5M Safety Floor Strip */}
      {isFloorActive && (
        <div
          className="grain-card-compact"
          style={{
            backgroundColor: GRAIN_COLORS.marigold,
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
          data-testid="group-safety-floor-banner"
        >
          <span style={{ fontSize: 11, fontWeight: 900 }} className="tabular-nums">
            5M FLOOR ACTIVE • {formatCountdown(floorState.remainingSeconds)}
          </span>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            style={{ padding: '4px 9px', fontSize: 11 }}
            onClick={() => void grainStore.stopSafetyFloorEarly()}
          >
            STOP EARLY
          </button>
        </div>
      )}

      {/* Main Unboxed Group Weekly Sand Clock matching Mockup Proportions */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
        }}
      >
        <SandClockCanvas
          remainingSeconds={
            isFloorActive && isOutOfSand
              ? floorState.remainingSeconds
              : state.group.group_remaining_seconds
          }
          capSeconds={
            isFloorActive && isOutOfSand
              ? GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS
              : state.group.group_weekly_cap_seconds
          }
          sandColor={isFloorActive ? GRAIN_COLORS.marigold : GRAIN_COLORS.tangerine}
          sessions={groupOrbs}
          isPassActive={anyLivePass || isFloorActive}
          interactive={canHold}
          width={232}
          height={286}
          onHoldStateChange={(holding, sec) => setHoldState({ holding, sec })}
          onUnlockReady={() => onOpenUnlockSheet('unlock')}
        />

        <div
          className="grain-pill-readout tabular-nums"
          style={{
            backgroundColor: holdState.holding
              ? GRAIN_COLORS.tangerine
              : isFloorActive
                ? GRAIN_COLORS.marigold
                : isOutOfSand
                  ? GRAIN_COLORS.surfaceMuted
                  : GRAIN_COLORS.acidSky,
          }}
        >
          {holdState.holding
            ? `${holdState.sec.toFixed(1)}s`
            : isFloorActive
              ? `FLOOR ${formatCountdown(floorState.remainingSeconds)}`
              : formatDurationPill(state.group.group_remaining_seconds, 'LEFT')}
        </div>

        {isFloorActive ? (
          <p className="grain-subtitle">5M SAFETY FLOOR RUNNING — STOP EARLY TO SAVE TIME</p>
        ) : floorState.status === 'paused_remaining' ? (
          <button
            type="button"
            className="grain-btn grain-btn-marigold grain-btn-sm"
            onClick={() => void grainStore.useSafetyFloor()}
          >
            USE REST OF 5M FLOOR ({formatCountdown(floorState.remainingSeconds)} LEFT)
          </button>
        ) : isOutOfSand ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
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
            {floorState.status === 'available' && (
              <button
                type="button"
                className="grain-btn grain-btn-marigold grain-btn-sm"
                onClick={() => void grainStore.useSafetyFloor()}
              >
                USE 5M SAFETY FLOOR
              </button>
            )}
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
          <p className="grain-subtitle">TAP ANY MEMBER TO INSPECT • HOLD CLOCK 10s</p>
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
