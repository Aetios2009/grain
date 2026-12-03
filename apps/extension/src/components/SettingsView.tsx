import {
  AVATAR_PRESETS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  MEMBER_SWATCHES,
  formatExactDuration,
  getAvatarPresetFromUrl,
  isTighteningGroupChange,
  isTighteningPersonalLimit,
  toAvatarPresetUrl,
  type AvatarPresetId,
  type FocusHourWindow,
  type ToneMode,
} from '@grain/shared';
import { ArrowLeft, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { grainStore, type GrainAppState } from '../lib/grainStore';
import { AvatarPortrait } from './AvatarPortrait';
import { MemberAvatar } from './MemberAvatar';

interface SettingsViewProps {
  state: GrainAppState;
  scope: 'personal' | 'group';
  onBack: () => void;
}

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function minutesToHHMM(min: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(min)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function hhmmToMinutes(val: string, fallback: number): number {
  const [hStr, mStr] = val.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function SettingsView({ state, scope, onBack }: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(state.currentUser.display_name);
  const [orbColor, setOrbColor] = useState(state.currentUser.orb_color);
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>(() =>
    getAvatarPresetFromUrl(state.currentUser.avatar_url, state.currentUser.display_name)
  );
  const [dailyLimitSec, setDailyLimitSec] = useState(state.currentUser.daily_limit_seconds);
  const [domainSearch, setDomainSearch] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newNote, setNewNote] = useState('');

  const [groupCapPct, setGroupCapPct] = useState(state.group?.group_cap_percent ?? 70);
  const [ratchetPct, setRatchetPct] = useState(state.group?.weekly_ratchet_percent ?? 10);
  const [focusHours, setFocusHours] = useState<FocusHourWindow[]>(
    state.group?.group_focus_hours ?? []
  );
  const [editingFocusId, setEditingFocusId] = useState<string | null>(null);
  const [showNewFocusCreator, setShowNewFocusCreator] = useState(false);
  const [newFocusStart, setNewFocusStart] = useState(14 * 60);
  const [newFocusEnd, setNewFocusEnd] = useState(17 * 60);
  const [newFocusDays, setNewFocusDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const [copied, setCopied] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const isDailyLowering = isTighteningPersonalLimit(
    state.currentUser.daily_limit_seconds,
    dailyLimitSec
  );

  const isGroupTightening = state.group
    ? isTighteningGroupChange(
        {
          groupCapPercent: state.group.group_cap_percent,
          weeklyRatchetPercent: state.group.weekly_ratchet_percent,
          focusHours: state.group.group_focus_hours,
        },
        {
          groupCapPercent: groupCapPct,
          weeklyRatchetPercent: ratchetPct,
          focusHours,
        }
      )
    : true;

  const filteredDomains = state.privateSettings.blocked_domains.filter((d) =>
    d.toLowerCase().includes(domainSearch.trim().toLowerCase())
  );

  async function saveProfile(nextColor = orbColor, nextAvatar = state.currentUser.avatar_url) {
    const res = await grainStore.updateProfile({
      displayName,
      orbColor: nextColor,
      avatarUrl: nextAvatar,
    });
    if (res.ok) setFeedback({ kind: 'ok', text: 'Profile saved.' });
    else setFeedback({ kind: 'err', text: res.error ?? 'Failed to save profile.' });
  }

  async function handleSaveDailyLimit() {
    const res = await grainStore.updateDailyLimit(dailyLimitSec);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Could not update limit.' });
    } else if (res.pendingApproval) {
      setFeedback({
        kind: 'ok',
        text: state.group
          ? 'Limit raise vote posted to Group Chat (1 approval needed).'
          : 'Higher limit scheduled for next Monday.',
      });
    } else {
      setFeedback({ kind: 'ok', text: 'Daily limit lowered immediately.' });
    }
  }

  async function handleToneChange(tone: ToneMode) {
    await grainStore.updateProfile({ toneMode: tone });
  }

  async function handleAddDomain() {
    if (!newDomain.trim()) return;
    const res = await grainStore.addBlockedDomain(newDomain);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Invalid domain.' });
      return;
    }
    setNewDomain('');
    setFeedback({ kind: 'ok', text: 'Domain added immediately (Tier 1).' });
  }

  async function handleRemoveOrSwapDomain(domain: string) {
    const res = await grainStore.removeOrSwapBlockedDomain(domain);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Could not update domain.' });
      return;
    }
    if (res.submittedVote) {
      setFeedback({
        kind: 'ok',
        text: 'Anonymous App Swap request posted to Group Chat (1 approval needed).',
      });
    } else {
      setFeedback({ kind: 'ok', text: `Removed ${domain}.` });
    }
  }

  async function handleAddSelfNote() {
    if (!newNote.trim()) return;
    const res = await grainStore.sendNote(state.currentUser.id, newNote, false);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Note pool full (9/9).' });
      return;
    }
    setNewNote('');
    setFeedback({ kind: 'ok', text: 'Saved note to self.' });
  }

  function handleCreateFocusWindow() {
    const start = Math.min(newFocusStart, Math.max(0, newFocusEnd - 15));
    const end = Math.max(newFocusEnd, start + 15);
    const id = `focus-${Date.now()}`;
    setFocusHours((prev) => [
      ...prev,
      {
        id,
        label: 'Focus Window',
        weekdays: newFocusDays.length > 0 ? newFocusDays : [1, 2, 3, 4, 5],
        startMinutes: start,
        endMinutes: end,
      },
    ]);
    setShowNewFocusCreator(false);
    setEditingFocusId(id);
  }

  function toggleFocusDay(windowId: string, day: number) {
    setFocusHours((prev) =>
      prev.map((w) => {
        if (w.id !== windowId) return w;
        const has = w.weekdays.includes(day);
        const nextDays = has
          ? w.weekdays.length > 1
            ? w.weekdays.filter((d) => d !== day)
            : w.weekdays
          : [...w.weekdays, day].sort((a, b) => a - b);
        return { ...w, weekdays: nextDays };
      })
    );
  }

  function updateFocusTimes(windowId: string, startMinutes: number, endMinutes: number) {
    const safeStart = Math.max(0, Math.min(23 * 60 + 44, startMinutes));
    const safeEnd = Math.max(safeStart + 15, Math.min(23 * 60 + 59, endMinutes));
    setFocusHours((prev) =>
      prev.map((w) =>
        w.id === windowId ? { ...w, startMinutes: safeStart, endMinutes: safeEnd } : w
      )
    );
  }

  async function handleSaveGroupRules() {
    const res = await grainStore.updateGroupRules({
      groupCapPercent: groupCapPct,
      weeklyRatchetPercent: ratchetPct,
      focusHours,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Could not save group rules.' });
    } else if (res.submittedVote) {
      setFeedback({
        kind: 'ok',
        text: 'Tier-3 majority vote posted to Group Chat.',
      });
    } else {
      setFeedback({ kind: 'ok', text: 'Group tightening applied immediately.' });
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Top Bar */}
      <header className="grain-header-row">
        <button
          type="button"
          className="grain-btn grain-btn-ivory grain-btn-sm"
          onClick={onBack}
        >
          <ArrowLeft size={14} strokeWidth={2.5} />
          <span>BACK</span>
        </button>

        {state.mode === 'demo' && (
          <span
            style={{
              backgroundColor: GRAIN_COLORS.marigold,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 9999,
              padding: '3px 9px',
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              fontWeight: 800,
            }}
          >
            LOCAL DEMO MODE
          </span>
        )}
      </header>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="grain-title-wrap">
          <h1 className="grain-title">
            {scope === 'group' ? 'GROUP SETTINGS' : 'SETTINGS'}
          </h1>
          <span
            className="grain-tilted-sticker"
            style={{
              backgroundColor:
                scope === 'group' ? GRAIN_COLORS.tangerine : GRAIN_COLORS.acidSky,
              color: GRAIN_COLORS.ink,
              top: -6,
              right: -28,
            }}
          >
            {scope === 'group' ? 'RULES' : 'YOU'}
          </span>
        </div>
      </div>

      {feedback && (
        <p className={feedback.kind === 'err' ? 'grain-inline-error' : 'grain-inline-info'}>
          {feedback.text}
        </p>
      )}

      {scope === 'personal' && (
        <>
          {/* 1. Profile & 8-Swatch Sand/Orb Color Picker */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
          PROFILE &amp; SAND/ORB COLOR
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MemberAvatar
            name={displayName || 'G'}
            orbColor={orbColor}
            avatarUrl={toAvatarPresetUrl(avatarPreset)}
            size={64}
          />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              type="text"
              className="grain-input"
              maxLength={32}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display Name"
            />
            <button
              type="button"
              className="grain-btn grain-btn-ivory grain-btn-sm"
              onClick={() => void saveProfile(orbColor, toAvatarPresetUrl(avatarPreset))}
            >
              SAVE NAME
            </button>
          </div>
        </div>

        {/* 8-Character Picker (4 Female + 4 Male) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
          {AVATAR_PRESETS.map((preset) => {
            const selected = preset.id === avatarPreset;
            return (
              <button
                key={preset.id}
                type="button"
                aria-label={`Select character ${preset.id}`}
                onClick={() => {
                  setAvatarPreset(preset.id);
                  void saveProfile(orbColor, toAvatarPresetUrl(preset.id));
                }}
                style={{
                  padding: 4,
                  borderRadius: 11,
                  border: `2.5px solid ${GRAIN_COLORS.ink}`,
                  backgroundColor: selected ? orbColor : GRAIN_COLORS.canvasCream,
                  boxShadow: selected ? `3px 3px 0px ${GRAIN_COLORS.ink}` : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div style={{ width: 44, height: 44 }}>
                  <AvatarPortrait name={preset.label} preset={preset.id} />
                </div>
              </button>
            );
          })}
        </div>

        {/* 8-Swatch Picker */}
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {MEMBER_SWATCHES.map((swatch) => {
            const selected = swatch.hex.toLowerCase() === orbColor.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                title={swatch.name}
                aria-label={swatch.name}
                onClick={() => {
                  setOrbColor(swatch.hex);
                  void saveProfile(swatch.hex, toAvatarPresetUrl(avatarPreset));
                }}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  border: `2px solid ${GRAIN_COLORS.ink}`,
                  backgroundColor: swatch.hex,
                  boxShadow: selected ? `3px 3px 0px ${GRAIN_COLORS.ink}` : 'none',
                  color: swatch.monogramColor,
                  fontWeight: 900,
                  fontSize: 15,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {selected ? '✓' : ''}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Daily Limit Card (30m - 4h) */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 800 }}>DAILY LIMIT</span>
          <span
            className="tabular-nums"
            style={{
              backgroundColor: GRAIN_COLORS.acidSky,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 9999,
              padding: '2px 10px',
              fontFamily: 'var(--font-display)',
              fontSize: 15,
            }}
          >
            {formatExactDuration(dailyLimitSec)} / DAY
          </span>
        </div>

        <input
          type="range"
          className="grain-slider"
          min={GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS}
          max={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
          step={GRAIN_BOUNDS.DAILY_LIMIT_STEP_SECONDS}
          value={dailyLimitSec}
          onChange={(e) => setDailyLimitSec(Number(e.target.value))}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              backgroundColor: isDailyLowering
                ? GRAIN_COLORS.acidSky
                : GRAIN_COLORS.marigold,
              border: `1.5px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 6,
              padding: '2px 7px',
              fontSize: 10,
              fontWeight: 800,
            }}
          >
            {isDailyLowering
              ? 'APPLIES IMMEDIATELY'
              : state.group
                ? 'REQUIRES 1 GROUP APPROVAL'
                : 'APPLIES NEXT MONDAY'}
          </span>
          <button
            type="button"
            className="grain-btn grain-btn-tangerine grain-btn-sm"
            disabled={dailyLimitSec === state.currentUser.daily_limit_seconds}
            onClick={handleSaveDailyLimit}
          >
            UPDATE LIMIT
          </button>
        </div>
      </section>

      {/* 3. Tone Mode Toggle */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 800 }}>BLOCK SCREEN TONE</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className={`grain-btn grain-btn-sm ${
              state.currentUser.tone_mode === 'roast'
                ? 'grain-btn-tangerine'
                : 'grain-btn-ivory'
            }`}
            onClick={() => void handleToneChange('roast')}
          >
            ROAST MODE
          </button>
          <button
            type="button"
            className={`grain-btn grain-btn-sm ${
              state.currentUser.tone_mode === 'supportive'
                ? 'grain-btn-sky'
                : 'grain-btn-ivory'
            }`}
            onClick={() => void handleToneChange('supportive')}
          >
            SUPPORTIVE MODE
          </button>
        </div>
        <p className="grain-subtitle">
          {state.currentUser.tone_mode === 'roast'
            ? '"I want your data. Keep holding that button."'
            : '"Pause for a breath. Whatever you opened this for probably isn\'t worth your sand."'}
        </p>
      </section>

      {/* 4. Blocked Domains Manager */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 800 }}>
            BLOCKED DOMAINS ({state.privateSettings.blocked_domains.length})
          </span>
          {state.privateSettings.unlocked_swap_credits > 0 && (
            <span
              style={{
                background: GRAIN_COLORS.mint,
                border: `1.5px solid ${GRAIN_COLORS.ink}`,
                borderRadius: 6,
                padding: '1px 6px',
                fontSize: 10,
                fontWeight: 800,
              }}
            >
              {state.privateSettings.unlocked_swap_credits} SWAP CREDIT
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="grain-input"
            placeholder="Add domain (e.g. reddit.com)"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
          />
          <button
            type="button"
            className="grain-btn grain-btn-tangerine grain-btn-sm"
            onClick={handleAddDomain}
          >
            <Plus size={14} strokeWidth={2.5} />
            ADD
          </button>
        </div>

        <input
          type="text"
          className="grain-input"
          placeholder="Filter blocked domains..."
          value={domainSearch}
          onChange={(e) => setDomainSearch(e.target.value)}
          style={{ padding: '6px 9px', fontSize: 12 }}
        />

        {state.group && state.members.length > 1 && (
          <div
            style={{
              backgroundColor: GRAIN_COLORS.marigold,
              border: `1.5px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 8,
              padding: '5px 8px',
              fontSize: 10,
              fontWeight: 800,
            }}
          >
            Swapping/removing requires 1 group approval — app names stay private
          </div>
        )}

        <div style={{ maxHeight: 140, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filteredDomains.map((d) => (
            <div
              key={d}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: GRAIN_COLORS.canvasCream,
                border: `1.5px solid ${GRAIN_COLORS.ink}`,
                borderRadius: 9,
                padding: '6px 9px',
              }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700 }}>
                {d}
              </span>
              <button
                type="button"
                className="grain-btn grain-btn-ivory grain-btn-sm"
                style={{ padding: '3px 8px', fontSize: 10 }}
                onClick={() => void handleRemoveOrSwapDomain(d)}
              >
                {state.group && state.members.length > 1 && state.privateSettings.unlocked_swap_credits === 0
                  ? 'REQUEST SWAP'
                  : 'REMOVE'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Saved Block-Screen Notes (X / 9) */}
      <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 800 }}>SAVED BLOCK-SCREEN NOTES</span>
          <span
            className="tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 800 }}
          >
            {state.notes.length} / {GRAIN_BOUNDS.MAX_CUSTOM_NOTES}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="grain-input"
            maxLength={GRAIN_BOUNDS.MAX_NOTE_CHARS}
            disabled={state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES}
            placeholder={
              state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES
                ? '9/9 full — delete a note first'
                : '+ ADD NOTE TO SELF (120 chars)'
            }
            value={newNote}
            onChange={(e) => setNewNote(e.target.value.slice(0, GRAIN_BOUNDS.MAX_NOTE_CHARS))}
          />
          <button
            type="button"
            className="grain-btn grain-btn-sky grain-btn-sm"
            disabled={
              state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES || !newNote.trim()
            }
            onClick={handleAddSelfNote}
          >
            ADD
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {state.notes.map((n) => {
            const attr =
              n.sender_id && n.sender_id !== n.recipient_id
                ? n.is_anonymous
                  ? '— Anonymous'
                  : `— ${n.sender_name ?? 'Group Member'}`
                : '— Note to self';
            return (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  background: GRAIN_COLORS.canvasCream,
                  border: `1.5px solid ${GRAIN_COLORS.ink}`,
                  borderRadius: 9,
                  padding: '6px 9px',
                }}
              >
                <div style={{ fontSize: 11, lineHeight: 1.3 }}>
                  <div style={{ fontWeight: 800 }}>{n.body}</div>
                  <div style={{ color: GRAIN_COLORS.mutedText, fontWeight: 700 }}>{attr}</div>
                </div>
                <button
                  type="button"
                  aria-label="Delete note"
                  className="grain-btn grain-btn-ivory grain-btn-sm"
                  style={{ padding: '4px 7px' }}
                  onClick={() => void grainStore.deleteNote(n.id)}
                >
                  <Trash2 size={13} strokeWidth={2.5} />
                </button>
              </div>
              );
            })}
          </div>
        </section>

        {/* Account & Preview Actions */}
        <section className="grain-card-compact" style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            style={{ flex: 1 }}
            onClick={() => void grainStore.replayOnboarding()}
          >
            REPLAY ONBOARDING
          </button>
          <button
            type="button"
            className="grain-btn grain-btn-ivory grain-btn-sm"
            onClick={() => void grainStore.signOut()}
          >
            SIGN OUT
          </button>
        </section>
      </>
      )}

      {/* Group Rules & Membership (Accessible ONLY from Group Clock) */}
      {scope === 'group' && !state.group && (
        <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 800 }}>NO GROUP YET</span>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: GRAIN_COLORS.mutedText }}>
            Create or join a group from the Group Clock tab to configure shared caps and focus
            hours.
          </p>
        </section>
      )}

      {scope === 'group' && state.group && (
        <section className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800 }}>GROUP RULES &amp; MEMBERSHIP</span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                fontWeight: 800,
                backgroundColor: GRAIN_COLORS.canvasCream,
                border: `1.5px solid ${GRAIN_COLORS.ink}`,
                borderRadius: 9999,
                padding: '2px 8px',
              }}
            >
              {state.members.length} MEMBERS
            </span>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800 }}>
              <span>GROUP WEEKLY CAP</span>
              <span className="tabular-nums">{groupCapPct}%</span>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 800, color: GRAIN_COLORS.mutedText }}>
              <span>← TIGHTER ({GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}%)</span>
              <span>LOOSER ({GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}%) →</span>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800 }}>
              <span>MONDAY SHRINK RATCHET</span>
              <span className="tabular-nums">{ratchetPct}%</span>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 800, color: GRAIN_COLORS.mutedText }}>
              <span>← TIGHTER ({GRAIN_BOUNDS.MAX_RATCHET_PERCENT}%)</span>
              <span>LOOSER ({GRAIN_BOUNDS.MIN_RATCHET_PERCENT}%) →</span>
            </div>
          </div>

          {/* Focus Hours (Full Create & Edit Days/Time) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 800 }}>FOCUS HOURS</span>
              <button
                type="button"
                className="grain-btn grain-btn-ivory grain-btn-sm"
                onClick={() => setShowNewFocusCreator((prev) => !prev)}
              >
                {showNewFocusCreator ? 'CANCEL' : '+ ADD WINDOW'}
              </button>
            </div>

            {showNewFocusCreator && (
              <div
                style={{
                  background: GRAIN_COLORS.acidSky,
                  border: `2px solid ${GRAIN_COLORS.ink}`,
                  borderRadius: 11,
                  padding: 9,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 900 }}>NEW FOCUS WINDOW</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type="time"
                    className="grain-input"
                    style={{ padding: '4px 6px', fontSize: 12 }}
                    value={minutesToHHMM(newFocusStart)}
                    onChange={(e) => setNewFocusStart(hhmmToMinutes(e.target.value, newFocusStart))}
                  />
                  <span style={{ fontWeight: 900, fontSize: 11 }}>TO</span>
                  <input
                    type="time"
                    className="grain-input"
                    style={{ padding: '4px 6px', fontSize: 12 }}
                    value={minutesToHHMM(newFocusEnd)}
                    onChange={(e) => setNewFocusEnd(hhmmToMinutes(e.target.value, newFocusEnd))}
                  />
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {WEEKDAY_SHORT.map((lbl, idx) => {
                    const active = newFocusDays.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setNewFocusDays((prev) =>
                            prev.includes(idx)
                              ? prev.length > 1
                                ? prev.filter((d) => d !== idx)
                                : prev
                              : [...prev, idx].sort((a, b) => a - b)
                          )
                        }
                        style={{
                          flex: 1,
                          padding: '4px 0',
                          borderRadius: 7,
                          border: `1.5px solid ${GRAIN_COLORS.ink}`,
                          backgroundColor: active
                            ? GRAIN_COLORS.tangerine
                            : GRAIN_COLORS.surfaceIvory,
                          color: active ? GRAIN_COLORS.white : GRAIN_COLORS.ink,
                          fontSize: 10,
                          fontWeight: 900,
                          cursor: 'pointer',
                        }}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="grain-btn grain-btn-tangerine grain-btn-sm"
                  onClick={handleCreateFocusWindow}
                >
                  CREATE WINDOW
                </button>
              </div>
            )}

            {focusHours.map((fh) => {
              const isEditing = editingFocusId === fh.id;
              return (
                <div
                  key={fh.id}
                  style={{
                    background: GRAIN_COLORS.canvasCream,
                    border: `1.5px solid ${GRAIN_COLORS.ink}`,
                    borderRadius: 9,
                    padding: '8px 9px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div>
                      <div className="tabular-nums">
                        {minutesToHHMM(fh.startMinutes)} – {minutesToHHMM(fh.endMinutes)}
                      </div>
                      <div style={{ fontSize: 10, color: GRAIN_COLORS.mutedText }}>
                        {fh.weekdays.map((w) => WEEKDAY_SHORT[w]).join(' ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="grain-btn grain-btn-ivory grain-btn-sm"
                        style={{ padding: '3px 7px' }}
                        aria-label="Edit focus window"
                        onClick={() => setEditingFocusId(isEditing ? null : fh.id)}
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        className="grain-btn grain-btn-ivory grain-btn-sm"
                        style={{ padding: '3px 7px' }}
                        aria-label="Delete focus window"
                        onClick={() => setFocusHours((prev) => prev.filter((x) => x.id !== fh.id))}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4, borderTop: `1px dashed ${GRAIN_COLORS.ink}` }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="time"
                          className="grain-input"
                          style={{ padding: '4px 6px', fontSize: 12 }}
                          value={minutesToHHMM(fh.startMinutes)}
                          onChange={(e) =>
                            updateFocusTimes(
                              fh.id,
                              hhmmToMinutes(e.target.value, fh.startMinutes),
                              fh.endMinutes
                            )
                          }
                        />
                        <span style={{ fontWeight: 900, fontSize: 11 }}>TO</span>
                        <input
                          type="time"
                          className="grain-input"
                          style={{ padding: '4px 6px', fontSize: 12 }}
                          value={minutesToHHMM(fh.endMinutes)}
                          onChange={(e) =>
                            updateFocusTimes(
                              fh.id,
                              fh.startMinutes,
                              hhmmToMinutes(e.target.value, fh.endMinutes)
                            )
                          }
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {WEEKDAY_SHORT.map((lbl, idx) => {
                          const active = fh.weekdays.includes(idx);
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => toggleFocusDay(fh.id, idx)}
                              style={{
                                flex: 1,
                                padding: '4px 0',
                                borderRadius: 7,
                                border: `1.5px solid ${GRAIN_COLORS.ink}`,
                                backgroundColor: active
                                  ? GRAIN_COLORS.acidSky
                                  : GRAIN_COLORS.surfaceIvory,
                                fontSize: 10,
                                fontWeight: 900,
                                cursor: 'pointer',
                              }}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="grain-btn grain-btn-sky grain-btn-sm"
            onClick={handleSaveGroupRules}
          >
            {isGroupTightening
              ? 'SAVE TIGHTENING (INSTANT)'
              : 'PROPOSE LOOSENING (MAJORITY VOTE)'}
          </button>

          {/* Invite Code Card */}
          <div
            style={{
              background: GRAIN_COLORS.canvasCream,
              border: `2px solid ${GRAIN_COLORS.ink}`,
              borderRadius: 11,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800 }}>
                {state.group.invite_code}
              </span>
              <button
                type="button"
                className="grain-btn grain-btn-ivory grain-btn-sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(state.group!.invite_code);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
              >
                <Copy size={13} />
                {copied ? 'COPIED' : 'COPY CODE'}
              </button>
            </div>
            <span style={{ fontSize: 10, fontWeight: 700, color: GRAIN_COLORS.mutedText }}>
              Auto-rotates if anyone leaves or uninstalls
            </span>
          </div>

          <button
            type="button"
            className="grain-btn grain-btn-crimson grain-btn-sm"
            onClick={() => setShowLeaveModal(true)}
          >
            LEAVE GROUP
          </button>
        </section>
      )}

      {/* Leave Group Confirmation Modal (Group Settings only) */}
      {scope === 'group' && showLeaveModal && (
        <div className="grain-sheet-backdrop" onClick={() => setShowLeaveModal(false)}>
          <div className="grain-sheet" onClick={(e) => e.stopPropagation()}>
            <h2 className="grain-title" style={{ fontSize: 22, marginBottom: 8 }}>
              LEAVE GROUP?
            </h2>
            <p style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.4, margin: '0 0 12px' }}>
              Leaving requires a Tier-3 majority approval (⌊N/2⌋ + 1) from your group. If everyone
              votes No, you stay in the group. Only if zero members respond for 7 consecutive days
              does the request auto-complete.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="grain-btn grain-btn-ivory"
                style={{ flex: 1 }}
                onClick={() => setShowLeaveModal(false)}
              >
                CANCEL
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-crimson"
                style={{ flex: 1 }}
                onClick={() => {
                  void grainStore.requestLeaveGroup();
                  setShowLeaveModal(false);
                  onBack();
                }}
              >
                REQUEST LEAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
