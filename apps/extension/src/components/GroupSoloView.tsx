import { GRAIN_BOUNDS, GRAIN_COLORS, type FocusHourWindow } from '@grain/shared';
import { useState } from 'react';
import { grainStore } from '../lib/grainStore';

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function GroupSoloView() {
  const [inviteCode, setInviteCode] = useState('');
  const [groupCapPct, setGroupCapPct] = useState<number>(GRAIN_BOUNDS.DEFAULT_GROUP_CAP_PERCENT);
  const [ratchetPct, setRatchetPct] = useState<number>(GRAIN_BOUNDS.DEFAULT_RATCHET_PERCENT);
  const [enableFocus, setEnableFocus] = useState(true);
  const [focusStartHour, setFocusStartHour] = useState(9);
  const [focusEndHour, setFocusEndHour] = useState(12);
  const [focusWeekdays, setFocusWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoin() {
    setError(null);
    setBusy(true);
    const res = await grainStore.joinGroup(inviteCode);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not join group.');
  }

  async function handleCreate() {
    setError(null);
    setBusy(true);
    const focusHours: FocusHourWindow[] = enableFocus
      ? [
          {
            id: 'focus-1',
            label: 'Focus Hours',
            weekdays: focusWeekdays.length > 0 ? focusWeekdays : [1, 2, 3, 4, 5],
            startMinutes: focusStartHour * 60,
            endMinutes: focusEndHour * 60,
          },
        ]
      : [];

    const res = await grainStore.createGroup({
      groupCapPercent: groupCapPct,
      weeklyRatchetPercent: ratchetPct,
      focusHours,
    });
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not create group.');
  }

  function toggleWeekday(day: number) {
    setFocusWeekdays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort()
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {error && <p className="grain-inline-error">{error}</p>}

      {/* Join with Invite Code Card */}
      <section className="grain-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 className="grain-title" style={{ fontSize: 19 }}>
            JOIN A GROUP
          </h2>
          <span
            className="grain-tilted-sticker"
            style={{ backgroundColor: GRAIN_COLORS.acidSky }}
          >
            1 MAX
          </span>
        </div>
        <p className="grain-subtitle" style={{ marginBottom: 10 }}>
          Enter your friend group&apos;s invite code to share a weekly sand tank.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="grain-input"
            placeholder="GRAIN-8K4P"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}
          />
          <button
            type="button"
            className="grain-btn grain-btn-sky grain-btn-sm"
            disabled={busy || !inviteCode.trim()}
            onClick={handleJoin}
          >
            JOIN
          </button>
        </div>
      </section>

      {/* Create a Group Card */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="grain-title" style={{ fontSize: 19 }}>
          CREATE A GROUP
        </h2>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 4 }}>
            <span>GROUP WEEKLY CAP</span>
            <span className="tabular-nums" style={{ color: GRAIN_COLORS.tangerine }}>{groupCapPct}%</span>
          </div>
          <input
            type="range"
            className="grain-slider"
            min={GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}
            max={GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}
            step={5}
            value={groupCapPct}
            onChange={(e) => setGroupCapPct(Number(e.target.value))}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 800, color: GRAIN_COLORS.mutedText, marginTop: 2 }}>
            <span>← TIGHTER ({GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}%)</span>
            <span>LOOSER ({GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}%) →</span>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 4 }}>
            <span>MONDAY SHRINK RATCHET</span>
            <span className="tabular-nums" style={{ color: GRAIN_COLORS.acidSky }}>{ratchetPct}%</span>
          </div>
          <input
            type="range"
            className="grain-slider"
            min={GRAIN_BOUNDS.MIN_RATCHET_PERCENT}
            max={GRAIN_BOUNDS.MAX_RATCHET_PERCENT}
            step={5}
            value={GRAIN_BOUNDS.MAX_RATCHET_PERCENT - ratchetPct}
            onChange={(e) =>
              setRatchetPct(GRAIN_BOUNDS.MAX_RATCHET_PERCENT - Number(e.target.value))
            }
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 800, color: GRAIN_COLORS.mutedText, marginTop: 2 }}>
            <span>← TIGHTER ({GRAIN_BOUNDS.MAX_RATCHET_PERCENT}%)</span>
            <span>LOOSER ({GRAIN_BOUNDS.MIN_RATCHET_PERCENT}%) →</span>
          </div>
        </div>

        <div
          style={{
            background: GRAIN_COLORS.canvasCream,
            border: `2px solid ${GRAIN_COLORS.ink}`,
            borderRadius: 11,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
            <span>GROUP FOCUS HOURS</span>
            <input
              type="checkbox"
              checked={enableFocus}
              onChange={(e) => setEnableFocus(e.target.checked)}
            />
          </label>
          {enableFocus && (
            <>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, fontWeight: 700 }}>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={focusStartHour}
                  onChange={(e) => setFocusStartHour(Math.max(0, Math.min(23, Number(e.target.value))))}
                  className="grain-input"
                  style={{ width: 64, padding: '5px 8px' }}
                />
                <span>:00 to</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={focusEndHour}
                  onChange={(e) => setFocusEndHour(Math.max(1, Math.min(24, Number(e.target.value))))}
                  className="grain-input"
                  style={{ width: 64, padding: '5px 8px' }}
                />
                <span>:00</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {WEEKDAY_LABELS.map((lbl, idx) => {
                  const active = focusWeekdays.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleWeekday(idx)}
                      style={{
                        flex: 1,
                        padding: '4px 0',
                        borderRadius: 7,
                        border: `1.5px solid ${GRAIN_COLORS.ink}`,
                        background: active ? GRAIN_COLORS.acidSky : GRAIN_COLORS.surfaceIvory,
                        fontWeight: 800,
                        fontSize: 11,
                        cursor: 'pointer',
                      }}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className="grain-btn grain-btn-tangerine"
          disabled={busy}
          onClick={handleCreate}
        >
          CREATE GROUP
        </button>
      </section>
    </div>
  );
}
