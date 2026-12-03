import {
  AVATAR_PRESETS,
  DEFAULT_SUGGESTED_DOMAINS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  MEMBER_SWATCHES,
  formatExactDuration,
  getAvatarPresetFromUrl,
  toAvatarPresetUrl,
  type AvatarPresetId,
  type ToneMode,
} from '@grain/shared';
import { Check, Lock, Plus } from 'lucide-react';
import { useState } from 'react';
import { normalizeDomain } from '../lib/dnrRules';
import { grainStore, type GrainAppState } from '../lib/grainStore';
import { AvatarPortrait } from './AvatarPortrait';
import { MemberAvatar } from './MemberAvatar';
import { SandClockCanvas } from './SandClockCanvas';

interface OnboardingWizardProps {
  state: GrainAppState;
}

export function OnboardingWizard({ state }: OnboardingWizardProps) {
  const isReplay = state.isReplayingOnboarding;
  const [step, setStep] = useState(isReplay || state.authenticated ? 2 : 1);
  const [displayName, setDisplayName] = useState(
    isReplay
      ? state.currentUser.display_name
      : state.currentUser.display_name === 'Grain User'
        ? ''
        : state.currentUser.display_name
  );
  const [orbColor, setOrbColor] = useState<string>(
    state.currentUser.orb_color || GRAIN_COLORS.tangerine
  );
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>(() =>
    getAvatarPresetFromUrl(state.currentUser.avatar_url, state.currentUser.display_name)
  );
  const [beat, setBeat] = useState<1 | 2 | 3>(1);
  const [demoUnlocked, setDemoUnlocked] = useState(false);
  const [demoMinutes, setDemoMinutes] = useState(5);
  const [dailyLimitSec, setDailyLimitSec] = useState<number>(
    isReplay ? state.currentUser.daily_limit_seconds : GRAIN_BOUNDS.DEFAULT_DAILY_LIMIT_SECONDS
  );
  const [toneMode, setToneMode] = useState<ToneMode>(
    isReplay ? state.currentUser.tone_mode : 'roast'
  );
  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    isReplay
      ? state.privateSettings.blocked_domains
      : ['instagram.com', 'tiktok.com', 'youtube.com', 'x.com']
  );
  const [customDomain, setCustomDomain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const femalePresets = AVATAR_PRESETS.filter((p) => p.gender === 'female');
  const malePresets = AVATAR_PRESETS.filter((p) => p.gender === 'male');

  async function handleGoogleSignIn() {
    setError(null);
    setBusy(true);
    const res = await grainStore.signInWithGoogle();
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Sign-in failed.');
      return;
    }
    setStep(2);
  }

  function toggleDomain(domain: string) {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  }

  function addCustomDomain() {
    const norm = normalizeDomain(customDomain);
    if (!norm) {
      setError('Enter a valid domain like reddit.com');
      return;
    }
    setError(null);
    if (!selectedDomains.includes(norm)) {
      setSelectedDomains((prev) => [...prev, norm]);
    }
    setCustomDomain('');
  }

  async function handleFinish() {
    if (isReplay) {
      await grainStore.finishOnboardingReplay();
      return;
    }
    setError(null);
    setBusy(true);
    const res = await grainStore.completeOnboarding({
      displayName: displayName.trim() || 'Alex',
      orbColor,
      avatarUrl: toAvatarPresetUrl(avatarPreset),
      dailyLimitSeconds: dailyLimitSec,
      toneMode,
      blockedDomains: selectedDomains,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to complete setup.');
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        gap: 12,
        padding: '14px 16px 16px',
      }}
    >
      {/* 8-Segment Top Progress Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
        {Array.from({ length: 8 }).map((_, idx) => {
          const filled = idx + 1 <= step;
          return (
            <div
              key={idx}
              style={{
                height: 8,
                borderRadius: 9999,
                border: `1.5px solid ${GRAIN_COLORS.ink}`,
                backgroundColor: filled
                  ? GRAIN_COLORS.tangerine
                  : GRAIN_COLORS.surfaceMuted,
              }}
            />
          );
        })}
      </div>

      {isReplay && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: GRAIN_COLORS.marigold,
            border: `2px solid ${GRAIN_COLORS.ink}`,
            borderRadius: 10,
            padding: '6px 10px',
            fontSize: 11,
            fontWeight: 800,
          }}
        >
          <Lock size={13} strokeWidth={2.6} />
          <span>WALKTHROUGH REPLAY — SAVED SETTINGS LOCKED</span>
        </div>
      )}

      {error && <p className="grain-inline-error">{error}</p>}

      {/* Step Content */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 10,
          overflowY: 'auto',
        }}
      >
        {step === 1 && (
          <>
            <div style={{ textAlign: 'center', marginTop: 6 }}>
              <h1 className="grain-title" style={{ fontSize: 36 }}>
                GRAIN
              </h1>
              <p className="grain-subtitle" style={{ marginTop: 4 }}>
                Shared restraint with friends. Zero history tracking, zero ad SDKs.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <SandClockCanvas
                remainingSeconds={3600}
                capSeconds={3600}
                sandColor={orbColor}
                sessions={[
                  {
                    id: 'hero-1',
                    userId: 'u1',
                    memberName: displayName || 'You',
                    orbColor,
                    durationSeconds: 600,
                    createdAt: new Date().toISOString(),
                  },
                  {
                    id: 'hero-2',
                    userId: 'u2',
                    memberName: displayName || 'You',
                    orbColor,
                    durationSeconds: 900,
                    createdAt: new Date().toISOString(),
                  },
                ]}
                width={180}
                height={230}
              />
            </div>

            <button
              type="button"
              className="grain-btn grain-btn-ivory"
              disabled={busy}
              onClick={handleGoogleSignIn}
            >
              {busy ? 'CONNECTING...' : 'CONTINUE WITH GOOGLE'}
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h1 className="grain-title" style={{ fontSize: 28 }}>PICK CHARACTER &amp; COLOR</h1>
              <p className="grain-subtitle" style={{ marginTop: 2 }}>
                Your character, sand &amp; orbs share your chosen color everywhere.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <MemberAvatar
                name={displayName || 'YOU'}
                orbColor={orbColor}
                avatarUrl={toAvatarPresetUrl(avatarPreset)}
                size={68}
                showNamePill
                pillLabel={displayName.trim() || 'YOU'}
              />
              <input
                type="text"
                className="grain-input"
                maxLength={32}
                disabled={isReplay}
                placeholder="Choose your display name..."
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            {/* 8 Pre-made Illustrated Character Presets (4 Female + 4 Male) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 900, color: GRAIN_COLORS.mutedText }}>
                CHOOSE YOUR CHARACTER
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                {[...femalePresets, ...malePresets].map((preset) => {
                  const selected = preset.id === avatarPreset;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isReplay}
                      aria-label={`Character ${preset.id}`}
                      onClick={() => setAvatarPreset(preset.id)}
                      style={{
                        padding: 4,
                        borderRadius: 11,
                        border: `2.5px solid ${GRAIN_COLORS.ink}`,
                        backgroundColor: selected ? orbColor : GRAIN_COLORS.surfaceIvory,
                        boxShadow: selected ? `3px 3px 0px ${GRAIN_COLORS.ink}` : 'none',
                        cursor: isReplay ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div style={{ width: 46, height: 46 }}>
                        <AvatarPortrait name={preset.label} preset={preset.id} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
              {MEMBER_SWATCHES.map((s) => {
                const selected = s.hex.toLowerCase() === orbColor.toLowerCase();
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={isReplay}
                    aria-label={s.name}
                    onClick={() => setOrbColor(s.hex)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      border: `2px solid ${GRAIN_COLORS.ink}`,
                      backgroundColor: s.hex,
                      boxShadow: selected ? `3px 3px 0px ${GRAIN_COLORS.ink}` : 'none',
                      color: s.monogramColor,
                      fontWeight: 900,
                      cursor: isReplay ? 'not-allowed' : 'pointer',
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

            <button
              type="button"
              className="grain-btn grain-btn-tangerine"
              onClick={() => setStep(3)}
            >
              NEXT
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <h1 className="grain-title">HOW GRAIN WORKS</h1>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {[1, 2, 3].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBeat(b as 1 | 2 | 3)}
                    style={{
                      flex: 1,
                      padding: '6px 0',
                      borderRadius: 9999,
                      border: `2px solid ${GRAIN_COLORS.ink}`,
                      backgroundColor:
                        beat === b ? GRAIN_COLORS.acidSky : GRAIN_COLORS.surfaceIvory,
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    BEAT {b}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="grain-card"
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: 10,
              }}
            >
              {beat === 1 && (
                <>
                  <span
                    className="grain-tilted-sticker"
                    style={{ backgroundColor: GRAIN_COLORS.tangerine }}
                  >
                    DUAL CLOCKS
                  </span>
                  <SandClockCanvas
                    remainingSeconds={2400}
                    capSeconds={3600}
                    sandColor={orbColor}
                    sessions={[]}
                    isPassActive
                    width={134}
                    height={166}
                  />
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 800 }}>
                    Your Daily Clock pours into a shared Group Weekly tank (50%–80% of combined limits).
                  </p>
                </>
              )}

              {beat === 2 && (
                <>
                  <span
                    className="grain-tilted-sticker"
                    style={{ backgroundColor: GRAIN_COLORS.acidSky }}
                  >
                    MONDAY RATCHET
                  </span>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 40,
                      lineHeight: 1,
                      color: GRAIN_COLORS.ink,
                    }}
                  >
                    0% – 25% ↘
                  </div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 800 }}>
                    Every Monday at 00:00, unused personal restraint gently shrinks your daily allowance down to a 50% floor.
                  </p>
                </>
              )}

              {beat === 3 && (
                <>
                  <span
                    className="grain-tilted-sticker"
                    style={{ backgroundColor: GRAIN_COLORS.mint }}
                  >
                    SAFETY FLOOR
                  </span>
                  <div
                    className="grain-pill-readout"
                    style={{ backgroundColor: GRAIN_COLORS.acidSky }}
                  >
                    5m UNTRACKED 1x/DAY
                  </div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 800 }}>
                    Even at 0:00 sand, you get one full-color 5-minute Safety Floor per day—untracked and unlogged.
                  </p>
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="grain-btn grain-btn-ivory"
                onClick={() => setStep(2)}
              >
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                onClick={() => (beat < 3 ? setBeat((beat + 1) as 2 | 3) : setStep(4))}
              >
                {beat < 3 ? 'NEXT BEAT' : 'TRY IT NOW'}
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <h1 className="grain-title">HOW TO UNLOCK</h1>
              <p className="grain-subtitle" style={{ marginTop: 2 }}>
                {demoUnlocked
                  ? 'Drag the 1m–20m slider to see your sand drain live.'
                  : 'Press & hold the Sand Clock for 2s (10s in real use).'}
              </p>
            </div>

            {!demoUnlocked ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <SandClockCanvas
                  remainingSeconds={3600}
                  capSeconds={3600}
                  sandColor={orbColor}
                  sessions={[]}
                  interactive
                  holdDurationMs={2000}
                  width={180}
                  height={230}
                  onUnlockReady={() => setDemoUnlocked(true)}
                />
                <span className="grain-subtitle">HOLD CLOCK 2s DEMO</span>
              </div>
            ) : (
              <div className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
                <SandClockCanvas
                  remainingSeconds={Math.max(0, 3600 - demoMinutes * 60)}
                  capSeconds={3600}
                  sandColor={orbColor}
                  sessions={[]}
                  previewDrainRatio={demoMinutes / 20}
                  width={136}
                  height={166}
                />
                <div style={{ width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 4 }}>
                    <span>DEMO PASS</span>
                    <span className="tabular-nums">{demoMinutes}m</span>
                  </div>
                  <input
                    type="range"
                    className="grain-slider"
                    min={1}
                    max={20}
                    value={demoMinutes}
                    onChange={(e) => setDemoMinutes(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="grain-btn grain-btn-ivory"
                onClick={() => setStep(3)}
              >
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                onClick={() => setStep(5)}
              >
                {demoUnlocked ? 'NICE — CONTINUE' : 'SKIP DEMO'}
              </button>
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <div>
              <h1 className="grain-title" style={{ fontSize: 22 }}>
                WHAT DO YOU WANT YOUR DAILY LIMIT TO BE?
              </h1>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <SandClockCanvas
                remainingSeconds={dailyLimitSec}
                capSeconds={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
                sandColor={orbColor}
                sessions={[]}
                width={156}
                height={196}
              />
              <span className="grain-pill-readout tabular-nums">
                {formatExactDuration(dailyLimitSec)} / DAY
              </span>
            </div>

            <input
              type="range"
              className="grain-slider"
              disabled={isReplay}
              min={GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS}
              max={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
              step={GRAIN_BOUNDS.DAILY_LIMIT_STEP_SECONDS}
              value={dailyLimitSec}
              onChange={(e) => {
                if (!isReplay) setDailyLimitSec(Number(e.target.value));
              }}
            />

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="grain-btn grain-btn-ivory" onClick={() => setStep(4)}>
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                onClick={() => setStep(6)}
              >
                NEXT
              </button>
            </div>
          </>
        )}

        {step === 6 && (
          <>
            <div>
              <h1 className="grain-title">PICK YOUR BLOCK TONE</h1>
              <p className="grain-subtitle" style={{ marginTop: 2 }}>
                Changeable anytime in Settings.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                disabled={isReplay}
                onClick={() => setToneMode('roast')}
                className="grain-card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  backgroundColor:
                    toneMode === 'roast' ? GRAIN_COLORS.marigold : GRAIN_COLORS.surfaceIvory,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span
                  className="grain-tilted-sticker"
                  style={{ backgroundColor: GRAIN_COLORS.tangerine, alignSelf: 'flex-start' }}
                >
                  ROAST
                </span>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 800, lineHeight: 1.35 }}>
                  &ldquo;I want your data. Keep holding that button.&rdquo;
                </p>
              </button>

              <button
                type="button"
                disabled={isReplay}
                onClick={() => setToneMode('supportive')}
                className="grain-card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  backgroundColor:
                    toneMode === 'supportive' ? GRAIN_COLORS.acidSky : GRAIN_COLORS.surfaceIvory,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span
                  className="grain-tilted-sticker"
                  style={{ backgroundColor: GRAIN_COLORS.acidSky, alignSelf: 'flex-start' }}
                >
                  SUPPORTIVE
                </span>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 800, lineHeight: 1.35 }}>
                  &ldquo;Future-you will be genuinely glad you closed this right now.&rdquo;
                </p>
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="grain-btn grain-btn-ivory" onClick={() => setStep(5)}>
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                onClick={() => setStep(7)}
              >
                NEXT
              </button>
            </div>
          </>
        )}

        {step === 7 && (
          <>
            <div>
              <h1 className="grain-title">BLOCKED DOMAINS</h1>
              <p className="grain-subtitle" style={{ marginTop: 2 }}>
                Private to your account only. Groupmates never see your sites.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {Array.from(new Set([...DEFAULT_SUGGESTED_DOMAINS, ...selectedDomains])).map((d) => {
                const active = selectedDomains.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={isReplay}
                    onClick={() => toggleDomain(d)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      border: `2px solid ${GRAIN_COLORS.ink}`,
                      borderRadius: 9999,
                      padding: '6px 11px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      fontWeight: 800,
                      backgroundColor: active
                        ? GRAIN_COLORS.tangerine
                        : GRAIN_COLORS.surfaceIvory,
                      boxShadow: active ? `2px 2px 0px ${GRAIN_COLORS.ink}` : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {active && <Check size={12} strokeWidth={3} />}
                    {d}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="grain-input"
                disabled={isReplay}
                placeholder="Add another domain..."
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
              />
              <button
                type="button"
                disabled={isReplay}
                className="grain-btn grain-btn-ivory grain-btn-sm"
                onClick={addCustomDomain}
              >
                <Plus size={14} strokeWidth={2.5} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="grain-btn grain-btn-ivory" onClick={() => setStep(6)}>
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                onClick={() => setStep(8)}
              >
                NEXT
              </button>
            </div>
          </>
        )}

        {step === 8 && (
          <>
            <div>
              <h1 className="grain-title">YOU&apos;RE READY</h1>
              <p className="grain-subtitle" style={{ marginTop: 2 }}>
                Privacy-first browser blocking active.
              </p>
            </div>

            <div className="grain-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800 }}>
                Zero Browser Notifications
              </div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: GRAIN_COLORS.mutedText }}>
                Grain never requests browser notification permissions. View group requests and chat
                directly in Tab 3 (Group Chat).
              </p>
              <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>
                Incognito Protection
              </div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: GRAIN_COLORS.mutedText }}>
                Enable &ldquo;Allow in Incognito&rdquo; in Chrome extension Details to block
                private windows too. Join or create a group anytime from Tab 2!
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="grain-btn grain-btn-ivory" onClick={() => setStep(7)}>
                BACK
              </button>
              <button
                type="button"
                className="grain-btn grain-btn-tangerine"
                style={{ flex: 1 }}
                disabled={busy}
                onClick={handleFinish}
              >
                {busy
                  ? 'SAVING...'
                  : isReplay
                    ? 'BACK TO GRAIN (NO CHANGES)'
                    : 'START USING GRAIN'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
