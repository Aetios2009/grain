import {
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  formatCountdown,
  formatDurationPill,
} from '@grain/shared';
import { Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { grainStore, type GrainAppState } from '../lib/grainStore';
import { MemberAvatar } from './MemberAvatar';
import { SandClockCanvas } from './SandClockCanvas';

interface TabPersonalClockProps {
  state: GrainAppState;
  onOpenSettings: () => void;
  onOpenUnlockSheet: (mode: 'unlock' | 'focus_request') => void;
}

export function TabPersonalClock({
  state,
  onOpenSettings,
  onOpenUnlockSheet,
}: TabPersonalClockProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [holdState, setHoldState] = useState<{ holding: boolean; sec: number }>({
    holding: false,
    sec: 10,
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { personalRemaining, groupRemaining, inFocusHours } =
    grainStore.getRemainingSecondsSnapshot();

  const effectiveRemaining =
    groupRemaining !== null
      ? Math.min(personalRemaining, groupRemaining)
      : personalRemaining;

  const activePassRemainingSec = useMemo(() => {
    if (!state.activePass) return 0;
    const diff = Math.floor((Date.parse(state.activePass.expires_at) - nowMs) / 1000);
    return Math.max(0, diff);
  }, [state.activePass, nowMs]);

  const floorState = grainStore.getSafetyFloorState(nowMs);
  const isFloorActive = floorState.status === 'active';

  useEffect(() => {
    if (
      (state.activePass && activePassRemainingSec <= 0) ||
      (state.floorExpiresAt && Date.parse(state.floorExpiresAt) <= nowMs)
    ) {
      void grainStore.finalizeExpiredPassIfNeeded();
    }
  }, [state.activePass, activePassRemainingSec, state.floorExpiresAt, nowMs]);

  const personalOrbs = grainStore.getPersonalOrbsToday();
  const isOutOfSand = effectiveRemaining < 60;
  const isUnlockedNow = Boolean(state.activePass && activePassRemainingSec > 0) || isFloorActive;
  const canHold = !isUnlockedNow && !isOutOfSand && !inFocusHours;

  const clockRemainingSeconds = isFloorActive && isOutOfSand
    ? floorState.remainingSeconds
    : state.currentUser.personal_remaining_seconds;
  const clockCapSeconds = isFloorActive && isOutOfSand
    ? GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS
    : state.currentUser.daily_limit_seconds;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
      {/* Header: PERSONAL on left + own illustrated Settings trigger on right */}
      <header className="grain-header-row">
        <div className="grain-title-wrap">
          <h1 className="grain-title">PERSONAL</h1>
          {isUnlockedNow && (
            <span
              className="grain-tilted-sticker"
              style={{
                backgroundColor: isFloorActive
                  ? GRAIN_COLORS.marigold
                  : GRAIN_COLORS.tangerine,
                color: isFloorActive ? GRAIN_COLORS.ink : GRAIN_COLORS.canvasCream,
              }}
            >
              {isFloorActive ? 'FLOOR' : 'LIVE'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Open Personal Settings"
          data-testid="settings-avatar-trigger"
          style={{
            position: 'relative',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <MemberAvatar
            name={state.currentUser.display_name}
            orbColor={state.currentUser.orb_color}
            avatarUrl={state.currentUser.avatar_url}
            size={44}
            showNamePill={false}
          />
          <span
            style={{
              position: 'absolute',
              right: -4,
              bottom: -4,
              width: 20,
              height: 20,
              borderRadius: 9999,
              backgroundColor: GRAIN_COLORS.acidSky,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `1.5px 1.5px 0px ${GRAIN_COLORS.ink}`,
            }}
          >
            <Settings size={11} strokeWidth={2.8} color={GRAIN_COLORS.ink} />
          </span>
        </button>
      </header>

      {/* Active Pass Sticky #FF5C00 Banner */}
      {state.activePass && activePassRemainingSec > 0 && (
        <div
          className="grain-card-compact"
          style={{
            backgroundColor: GRAIN_COLORS.tangerine,
            color: GRAIN_COLORS.canvasCream,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>
              ACTIVE PASS • ALL DOMAINS UNLOCKED
            </div>
            <div
              className="tabular-nums"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 24,
                lineHeight: 1,
              }}
            >
              {formatCountdown(activePassRemainingSec)}
            </div>
          </div>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            onClick={() => void grainStore.stopPassEarly()}
          >
            STOP EARLY
          </button>
        </div>
      )}

      {/* Active 5-Minute Safety Floor Live Banner */}
      {isFloorActive && (
        <div
          className="grain-card-compact"
          style={{
            backgroundColor: GRAIN_COLORS.marigold,
            color: GRAIN_COLORS.ink,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
          data-testid="safety-floor-banner"
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>
              5M SAFETY FLOOR ACTIVE
            </div>
            <div
              className="tabular-nums"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 24,
                lineHeight: 1,
              }}
            >
              {formatCountdown(floorState.remainingSeconds)}
            </div>
          </div>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            onClick={() => void grainStore.stopSafetyFloorEarly()}
          >
            STOP EARLY
          </button>
        </div>
      )}

      {/* Unboxed Personal Sand Clock Centerpiece */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        <SandClockCanvas
          remainingSeconds={clockRemainingSeconds}
          capSeconds={clockCapSeconds}
          sandColor={
            isFloorActive
              ? GRAIN_COLORS.marigold
              : state.currentUser.orb_color || GRAIN_COLORS.tangerine
          }
          sessions={personalOrbs}
          isPassActive={isUnlockedNow}
          interactive={canHold}
          width={236}
          height={298}
          onHoldStateChange={(holding, sec) => setHoldState({ holding, sec })}
          onUnlockReady={() => onOpenUnlockSheet('unlock')}
        />

        {/* Acid Sky Readout Pill (switches to hold countdown or active floor timer) */}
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
              : formatDurationPill(state.currentUser.personal_remaining_seconds, 'LEFT TODAY')}
        </div>

        {/* Context-Aware Micro-Caption / Safety Floor Resume Action */}
        {state.activePass && activePassRemainingSec > 0 ? (
          <p className="grain-subtitle">PASS RUNNING — UNLOCKED ACROSS DEVICES</p>
        ) : isFloorActive ? (
          <p className="grain-subtitle">
            SAFETY FLOOR RUNNING — STOP EARLY TO BANK REMAINING TIME
          </p>
        ) : floorState.status === 'paused_remaining' ? (
          <button
            type="button"
            className="grain-btn grain-btn-marigold grain-btn-sm"
            onClick={() => void grainStore.useSafetyFloor()}
            data-testid="resume-safety-floor-btn"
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
                textAlign: 'center',
              }}
            >
              {personalRemaining < 60
                ? 'OUT OF SAND — RESETS AT 00:00'
                : 'OUT OF GROUP SAND — MONDAY 00:00'}
            </div>
            {floorState.status === 'available' ? (
              <button
                type="button"
                className="grain-btn grain-btn-marigold grain-btn-sm"
                onClick={() => void grainStore.useSafetyFloor()}
              >
                USE 5-MINUTE SAFETY FLOOR
              </button>
            ) : (
              <span className="grain-subtitle">5M SAFETY FLOOR USED TODAY</span>
            )}
          </div>
        ) : inFocusHours ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="grain-btn grain-btn-sky grain-btn-sm"
              onClick={() => onOpenUnlockSheet('focus_request')}
            >
              FOCUS HOURS ACTIVE — REQUEST TIME
            </button>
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
        ) : (
          <p
            className="grain-subtitle"
            style={{ letterSpacing: '0.04em', textTransform: 'uppercase' }}
          >
            HOLD CLOCK 10s TO UNLOCK
          </p>
        )}
      </div>
    </div>
  );
}
