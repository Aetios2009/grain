import {
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  PRESET_EXCUSES,
  formatDurationPill,
  getMaxAvailablePassSeconds,
  type UnlockExcuseType,
} from '@grain/shared';
import { X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { grainStore, type GrainAppState } from '../lib/grainStore';
import { SandClockCanvas } from './SandClockCanvas';

interface UnlockPassSheetProps {
  mode: 'unlock' | 'focus_request';
  state: GrainAppState;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function UnlockPassSheet({
  mode,
  state,
  onClose,
  onSubmitted,
}: UnlockPassSheetProps) {
  const maxAvailableSec = getMaxAvailablePassSeconds(
    state.currentUser.personal_remaining_seconds,
    state.group ? state.group.group_remaining_seconds : null
  );
  const maxMinutes = Math.max(1, Math.min(20, Math.floor(maxAvailableSec / 60)));
  const [minutes, setMinutes] = useState(1);
  const [excuseType, setExcuseType] = useState<UnlockExcuseType>(PRESET_EXCUSES[0].id);
  const [customReason, setCustomReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSec = minutes * 60;
  const personalAfter = Math.max(0, state.currentUser.personal_remaining_seconds - selectedSec);
  const groupAfter = state.group
    ? Math.max(0, state.group.group_remaining_seconds - selectedSec)
    : null;
  const previewDrainRatio = Math.min(0.6, minutes / 20);

  const handleSubmit = useCallback(async () => {
    if (busy || maxAvailableSec < 60) return;
    setError(null);
    setBusy(true);
    const trimmedCustom = customReason.trim();
    const effectiveExcuse: UnlockExcuseType =
      mode === 'focus_request' && trimmedCustom ? 'focus_custom' : excuseType;

    const res =
      mode === 'unlock'
        ? await grainStore.startPass(selectedSec, effectiveExcuse, trimmedCustom || null)
        : await grainStore.requestFocusUnlock(selectedSec, effectiveExcuse, trimmedCustom || null);

    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not process pass.');
      return;
    }
    onSubmitted?.();
    onClose();
  }, [busy, customReason, excuseType, maxAvailableSec, mode, onClose, onSubmitted, selectedSec]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSubmit();
        return;
      }
      if (isTyping) return;
      if (e.key === '[' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setMinutes((m) => Math.max(1, m - 1));
      } else if (e.key === ']' || e.key === 'ArrowRight') {
        e.preventDefault();
        setMinutes((m) => Math.min(maxMinutes, m + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSubmit, maxMinutes, onClose]);

  return (
    <div className="grain-sheet-backdrop" onClick={onClose}>
      <div className="grain-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grain-header-row" style={{ marginBottom: 10 }}>
          <div className="grain-header-left">
            <h2 className="grain-title" style={{ fontSize: 22 }}>
              {mode === 'unlock' ? 'START UNLOCK PASS' : 'REQUEST TIME'}
            </h2>
            {mode === 'focus_request' && (
              <span
                className="grain-tilted-sticker"
                style={{ backgroundColor: GRAIN_COLORS.acidSky }}
              >
                FOCUS HOURS
              </span>
            )}
          </div>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            onClick={onClose}
            aria-label="Close unlock sheet"
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Live-animated side-by-side Personal & Group Sand Clocks */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: state.group ? '1fr 1fr' : '1fr',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div
            className="grain-card-compact"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 6px' }}
          >
            <span style={{ fontSize: 10, fontWeight: 800 }}>PERSONAL</span>
            <SandClockCanvas
              remainingSeconds={personalAfter}
              capSeconds={state.currentUser.daily_limit_seconds}
              sandColor={state.currentUser.orb_color || GRAIN_COLORS.tangerine}
              sessions={grainStore.getPersonalOrbsToday()}
              previewDrainRatio={previewDrainRatio * 0.2}
              width={116}
              height={148}
            />
            <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 800 }}>
              {formatDurationPill(personalAfter, 'LEFT')}
            </span>
          </div>

          {state.group && groupAfter !== null && (
            <div
              className="grain-card-compact"
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 6px' }}
            >
              <span style={{ fontSize: 10, fontWeight: 800 }}>GROUP</span>
              <SandClockCanvas
                remainingSeconds={groupAfter}
                capSeconds={state.group.group_weekly_cap_seconds}
                sandColor={GRAIN_COLORS.acidSky}
                sessions={grainStore.getGroupWeeklyOrbs()}
                previewDrainRatio={previewDrainRatio * 0.15}
                width={116}
                height={148}
              />
              <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 800 }}>
                {formatDurationPill(groupAfter, 'LEFT')}
              </span>
            </div>
          )}
        </div>

        {/* 1m - 20m Acid Sky Slider */}
        <div className="grain-card-compact" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 800 }}>PASS DURATION</span>
            <span
              className="tabular-nums"
              style={{
                background: GRAIN_COLORS.acidSky,
                border: `2px solid ${GRAIN_COLORS.ink}`,
                borderRadius: 9999,
                padding: '2px 10px',
                fontFamily: 'var(--font-display)',
                fontSize: 16,
              }}
            >
              {minutes}m
            </span>
          </div>
          <input
            type="range"
            className="grain-slider"
            min={1}
            max={maxMinutes}
            step={1}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
          <div
            className="tabular-nums"
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: GRAIN_COLORS.mutedText, marginTop: 4 }}
          >
            <span>1m</span>
            <span>{maxMinutes}m MAX</span>
          </div>
        </div>

        {/* 5 Preset Excuses + Optional 120-char reason */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
          <span style={{ fontSize: 11, fontWeight: 800 }}>
            PICK AN EXCUSE (SILENTLY LOGGED IN CHAT)
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PRESET_EXCUSES.map((ex) => {
              const selected = excuseType === ex.id && !customReason.trim();
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setExcuseType(ex.id);
                    setCustomReason('');
                  }}
                  style={{
                    border: `2px solid ${GRAIN_COLORS.ink}`,
                    borderRadius: 9999,
                    padding: '5px 10px',
                    fontSize: 11,
                    fontWeight: 800,
                    backgroundColor: selected
                      ? GRAIN_COLORS.acidSky
                      : GRAIN_COLORS.surfaceIvory,
                    boxShadow: selected ? `2px 2px 0px ${GRAIN_COLORS.ink}` : 'none',
                    cursor: 'pointer',
                    color: GRAIN_COLORS.ink,
                  }}
                >
                  {ex.label}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', marginTop: 2 }}>
            <input
              type="text"
              className="grain-input"
              maxLength={GRAIN_BOUNDS.MAX_EXCUSE_CHARS}
              placeholder="Or type custom reason + emojis (optional, 120 chars)..."
              value={customReason}
              onChange={(e) =>
                setCustomReason(e.target.value.slice(0, GRAIN_BOUNDS.MAX_EXCUSE_CHARS))
              }
            />
            <span
              className="tabular-nums"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 10,
                fontWeight: 700,
                color: GRAIN_COLORS.mutedText,
              }}
            >
              {customReason.length}/{GRAIN_BOUNDS.MAX_EXCUSE_CHARS}
            </span>
          </div>
        </div>

        {error && <p className="grain-inline-error" style={{ marginBottom: 8 }}>{error}</p>}

        <button
          type="button"
          className={`grain-btn ${mode === 'unlock' ? 'grain-btn-tangerine' : 'grain-btn-sky'}`}
          style={{ width: '100%' }}
          disabled={busy || maxAvailableSec < 60}
          onClick={() => void handleSubmit()}
        >
          {mode === 'unlock' ? `START ${minutes}m PASS` : `REQUEST ${minutes}m IN CHAT`}
        </button>
      </div>
    </div>
  );
}
