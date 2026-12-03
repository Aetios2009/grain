import {
  GRAIN_COLORS,
  formatCountdown,
  formatDurationPill,
} from '@grain/shared';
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

  useEffect(() => {
    if (state.activePass && activePassRemainingSec <= 0) {
      void grainStore.finalizeExpiredPassIfNeeded();
    }
  }, [state.activePass, activePassRemainingSec]);

  const personalOrbs = grainStore.getPersonalOrbsToday();
  const isOutOfSand = effectiveRemaining < 60;
  const canHold = !state.activePass && !isOutOfSand && !inFocusHours;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      {/* Header: PERSONAL on left + own 34x34px square avatar Settings trigger on right */}
      <header className="grain-header-row">
        <h1 className="grain-title">PERSONAL</h1>
        <MemberAvatar
          name={state.currentUser.display_name}
          orbColor={state.currentUser.orb_color}
          avatarUrl={state.currentUser.avatar_url}
          size={34}
          onClick={onOpenSettings}
          title="Open Settings"
          testId="settings-avatar-trigger"
        />
      </header>

      {/* Active Pass Sticky #FF5C00 Banner */}
      {state.activePass && activePassRemainingSec > 0 && (
        <div
          className="grain-card-compact"
          style={{
            backgroundColor: GRAIN_COLORS.tangerine,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>
              ACTIVE PASS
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
          remainingSeconds={state.currentUser.personal_remaining_seconds}
          capSeconds={state.currentUser.daily_limit_seconds}
          sandColor={state.currentUser.orb_color || GRAIN_COLORS.tangerine}
          sessions={personalOrbs}
          isPassActive={Boolean(state.activePass && activePassRemainingSec > 0)}
          interactive={canHold}
          width={212}
          height={272}
          onHoldStateChange={(holding, sec) => setHoldState({ holding, sec })}
          onUnlockReady={() => onOpenUnlockSheet('unlock')}
        />

        {/* Acid Sky Readout Pill (switches to live 10.0s monospace countdown during hold) */}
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
            : formatDurationPill(state.currentUser.personal_remaining_seconds, 'LEFT TODAY')}
        </div>

        {/* Context-Aware Micro-Caption / Action */}
        {state.activePass ? (
          <p className="grain-subtitle">PASS RUNNING — UNLOCKED ACROSS DEVICES</p>
        ) : isOutOfSand ? (
          <div
            style={{
              background: GRAIN_COLORS.surfaceMuted,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 12,
              padding: '8px 12px',
              fontSize: 11,
              fontWeight: 800,
              textAlign: 'center',
            }}
          >
            {personalRemaining < 60
              ? 'OUT OF SAND — RESETS AT 00:00'
              : 'OUT OF GROUP SAND — MONDAY 00:00'}
          </div>
        ) : inFocusHours ? (
          <button
            type="button"
            className="grain-btn grain-btn-sky grain-btn-sm"
            onClick={() => onOpenUnlockSheet('focus_request')}
          >
            FOCUS HOURS ACTIVE — REQUEST TIME
          </button>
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
