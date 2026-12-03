import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AVATAR_PRESETS,
  DEFAULT_SUGGESTED_ANDROID_APPS,
  DEFAULT_SUGGESTED_DOMAINS,
  GRAIN_BORDERS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  GRAIN_RADII,
  GRAIN_TIMING,
  MEMBER_SWATCHES,
  PRESET_BLOCK_SCREENS,
  formatExactDuration,
  getAvatarPresetFromUrl,
  getMonogramColorForHex,
  toAvatarPresetUrl,
  type AvatarPresetId,
  type ToneMode,
} from '@grain/shared';
import { MobileAvatarPortrait } from '../components/MobileAvatarPortrait';
import { PopSlider } from '../components/PopSlider';
import { SkiaSandClock } from '../components/SkiaSandClock';
import { hasLiveSupabaseEnv } from '../services/auth';
import { useGrain } from '../services/grainStore';
import { PUSH_PERMISSION_RATIONALE, registerPushToken } from '../services/push';
import { shieldBridge } from '../services/shieldBridge';
import {
  MemberAvatar,
  POP_FONTS,
  PopButton,
  PopCard,
  ReadoutPill,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';

export function OnboardingWizard() {
  const { state, signIn, completeOnboarding, finishOnboardingReplay } = useGrain();
  const isReplay = state.isReplayingOnboarding;

  const [step, setStep] = useState(isReplay ? 2 : 1);
  const [beat, setBeat] = useState<1 | 2 | 3>(1);
  const [demoUnlocked, setDemoUnlocked] = useState(false);
  const [demoDuration, setDemoDuration] = useState(300);

  const [displayName, setDisplayName] = useState(
    isReplay
      ? state.user.display_name
      : state.user.display_name === 'You'
        ? ''
        : state.user.display_name
  );
  const [orbColor, setOrbColor] = useState<string>(
    isReplay ? state.user.orb_color : MEMBER_SWATCHES[1]!.hex
  );
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>(() =>
    getAvatarPresetFromUrl(state.user.avatar_url, state.user.display_name)
  );
  const [dailyLimitSeconds, setDailyLimitSeconds] = useState<number>(
    isReplay ? state.user.daily_limit_seconds : GRAIN_BOUNDS.DEFAULT_DAILY_LIMIT_SECONDS
  );
  const [toneMode, setToneMode] = useState<ToneMode>(
    isReplay ? state.user.tone_mode : 'roast'
  );
  const [selectedPackages, setSelectedPackages] = useState<string[]>(
    isReplay
      ? state.privateSettings.blocked_android_packages
      : ['com.instagram.android', 'com.zhiliaoapp.musically']
  );
  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    isReplay
      ? state.privateSettings.blocked_domains
      : ['instagram.com', 'tiktok.com']
  );
  const [appSearch, setAppSearch] = useState('');
  const [showAllApps, setShowAllApps] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const launchableApps = useMemo(() => {
    const nativeApps = shieldBridge.getInstalledLaunchableApps();
    return nativeApps.length > 0
      ? nativeApps
      : DEFAULT_SUGGESTED_ANDROID_APPS.map((a) => ({
          packageName: a.packageName,
          label: a.label,
        }));
  }, []);

  const filteredApps = useMemo(
    () =>
      shieldBridge.mergeAndFilterApps(launchableApps, selectedPackages, appSearch),
    [launchableApps, selectedPackages, appSearch]
  );

  const displayedApps =
    appSearch.trim().length > 0 || showAllApps
      ? filteredApps
      : filteredApps.slice(0, 18);

  const handleGoogleContinue = async () => {
    setAuthError(null);
    try {
      await signIn();
      setStep(2);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Google Sign-In failed.');
    }
  };

  const handleFinish = async (requestNotifications: boolean) => {
    if (isReplay) {
      finishOnboardingReplay();
      return;
    }
    if (requestNotifications) {
      await registerPushToken(state.user.id);
    }
    if (shieldBridge.isNativeAvailable()) {
      shieldBridge.startMonitorService();
    }
    await completeOnboarding({
      displayName: displayName.trim() || 'Grain User',
      orbColor,
      avatarUrl: toAvatarPresetUrl(avatarPreset),
      dailyLimitSeconds,
      toneMode,
      blockedAndroidPackages: selectedPackages,
      blockedDomains: selectedDomains,
    });
  };

  return (
    <View style={popStyles.screenCanvas}>
      {/* 8-Step Top Segmented Progress Bar */}
      <View style={styles.progressRow}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
          <View
            key={idx}
            style={[
              styles.progressSegment,
              idx <= step && { backgroundColor: GRAIN_COLORS.tangerine },
            ]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* STEP 1: Google Sign-In */}
        {step === 1 && (
          <View style={styles.stepWrap}>
            <SkiaSandClock
              remainingSeconds={2700}
              capSeconds={3600}
              sessions={[]}
              topSandColor={orbColor}
              width={160}
              height={206}
            />
            <Text style={popStyles.displayTitle}>GRAIN</Text>
            <Text style={styles.pitchText}>
              Zero tracking. Zero paywalls. Shared restraint that turns daily
              limits into a group Sand Clock.
            </Text>

            {!hasLiveSupabaseEnv && (
              <View style={styles.demoNotice}>
                <Text style={popStyles.bodyBold}>
                  Local Preview Mode active (.env placeholders detected)
                </Text>
              </View>
            )}

            {authError && (
              <Text style={{ color: GRAIN_COLORS.crimson, fontWeight: '700' }}>
                {authError}
              </Text>
            )}

            <PopButton
              label="CONTINUE WITH GOOGLE"
              backgroundColor={GRAIN_COLORS.surfaceIvory}
              textColor={GRAIN_COLORS.ink}
              style={{ width: '100%' }}
              onPress={() => void handleGoogleContinue()}
            />
          </View>
        )}

        {/* STEP 2: Name, 8-Character Preset Picker & 8-Swatch Color Picker */}
        {step === 2 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>PICK CHARACTER & COLOR</Text>
            {isReplay && (
              <Text style={[popStyles.bodyBold, { color: GRAIN_COLORS.tangerine, marginTop: 4 }]}>
                WALKTHROUGH REPLAY — SAVED SETTINGS LOCKED
              </Text>
            )}
            <View style={{ marginVertical: 12 }}>
              <MemberAvatar
                displayName={displayName.trim() || 'YOU'}
                orbColor={orbColor}
                avatarUrl={toAvatarPresetUrl(avatarPreset)}
                size={76}
                showNamePill
              />
            </View>

            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              editable={!isReplay}
              placeholder="Choose display name (not auto-imported)"
              placeholderTextColor={GRAIN_COLORS.mutedText}
              maxLength={32}
              style={styles.input}
            />

            <View style={styles.presetGrid}>
              {AVATAR_PRESETS.map((preset) => {
                const selected = preset.id === avatarPreset;
                return (
                  <Pressable
                    key={preset.id}
                    disabled={isReplay}
                    accessibilityLabel={`Character ${preset.id}`}
                    onPress={() => setAvatarPreset(preset.id)}
                    style={[
                      styles.presetCard,
                      selected && { backgroundColor: orbColor },
                    ]}
                  >
                    <MobileAvatarPortrait name={preset.label} presetId={preset.id} size={46} />
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.swatchRow}>
              {MEMBER_SWATCHES.map((s) => {
                const selected = s.hex.toLowerCase() === orbColor.toLowerCase();
                return (
                  <Pressable
                    key={s.id}
                    disabled={isReplay}
                    onPress={() => setOrbColor(s.hex)}
                    style={[
                      styles.swatch,
                      { backgroundColor: s.hex },
                      selected && styles.swatchSelected,
                    ]}
                  >
                    {selected && (
                      <Text
                        style={{
                          fontWeight: '900',
                          color: getMonogramColorForHex(s.hex),
                        }}
                      >
                        ✓
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <PopButton
              label="NEXT"
              disabled={displayName.trim().length === 0}
              style={{ width: '100%', marginTop: 18 }}
              onPress={() => setStep(3)}
            />
          </View>
        )}

        {/* STEP 3: "How It Works" 3-Beat Visual Explainer */}
        {step === 3 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>HOW IT WORKS</Text>
            <View style={styles.beatTabs}>
              {[1, 2, 3].map((b) => (
                <Pressable
                  key={b}
                  onPress={() => setBeat(b as 1 | 2 | 3)}
                  style={[
                    styles.beatPill,
                    beat === b && { backgroundColor: GRAIN_COLORS.acidSky },
                  ]}
                >
                  <Text style={styles.beatPillText}>BEAT {b}</Text>
                </Pressable>
              ))}
            </View>

            <PopCard style={{ width: '100%' }}>
              {beat === 1 && (
                <View style={styles.beatCard}>
                  <TiltedSticker
                    label="50%–80% TANK"
                    backgroundColor={GRAIN_COLORS.acidSky}
                    textColor={GRAIN_COLORS.ink}
                  />
                  <Text style={popStyles.sectionTitle}>
                    PERSONAL DAILY → GROUP WEEKLY
                  </Text>
                  <Text style={popStyles.bodyMuted}>
                    Everyone&apos;s daily cap pours into one shared Monday–Sunday
                    Group Weekly hourglass capped at 50%–80%. If one person
                    drains it, everyone waits until Monday.
                  </Text>
                </View>
              )}
              {beat === 2 && (
                <View style={styles.beatCard}>
                  <TiltedSticker
                    label="0%–25% RATCHET"
                    backgroundColor={GRAIN_COLORS.tangerine}
                    textColor={GRAIN_COLORS.white}
                  />
                  <Text style={popStyles.sectionTitle}>
                    MONDAY 00:00 SHRINK RATCHET
                  </Text>
                  <Text style={popStyles.bodyMuted}>
                    Finish the week with leftover personal sand and your daily
                    cap automatically tightens by up to 0%–25% (never below 50%
                    of your starting limit).
                  </Text>
                </View>
              )}
              {beat === 3 && (
                <View style={styles.beatCard}>
                  <TiltedSticker
                    label="1x/DAY • 5m"
                    backgroundColor={GRAIN_COLORS.marigold}
                    textColor={GRAIN_COLORS.ink}
                  />
                  <Text style={popStyles.sectionTitle}>
                    FULL-COLOR 5-MIN SAFETY FLOOR
                  </Text>
                  <Text style={popStyles.bodyMuted}>
                    Even at 0:00 sand, you get one untracked, unlogged 5-minute
                    full-color Safety Floor per day directly from the Block
                    Screen.
                  </Text>
                </View>
              )}
            </PopCard>

            <PopButton
              label={beat < 3 ? 'NEXT BEAT' : 'TRY 2s DEMO HOLD'}
              style={{ width: '100%', marginTop: 14 }}
              onPress={() => {
                if (beat < 3) setBeat((beat + 1) as 1 | 2 | 3);
                else setStep(4);
              }}
            />
          </View>
        )}

        {/* STEP 4: "How to Unlock" Interactive 2s Demo Hold Walkthrough */}
        {step === 4 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>FEEL THE HOLD</Text>
            <Text style={styles.pitchText}>
              {demoUnlocked
                ? 'Drag the Acid Sky slider to see both clocks drain before your first block.'
                : 'Press and hold the Sand Clock for 2 seconds to feel the unlock sweep.'}
            </Text>

            {!demoUnlocked ? (
              <SkiaSandClock
                remainingSeconds={3600}
                capSeconds={3600}
                sessions={[]}
                topSandColor={orbColor}
                width={200}
                height={258}
                holdEnabled
                holdDurationMs={GRAIN_TIMING.onboardingDemoHoldMs}
                onHoldComplete={() => setDemoUnlocked(true)}
              />
            ) : (
              <View style={{ width: '100%', gap: 12, alignItems: 'center' }}>
                <SkiaSandClock
                  remainingSeconds={3600}
                  capSeconds={3600}
                  sessions={[]}
                  topSandColor={orbColor}
                  previewDrainSeconds={demoDuration}
                  width={180}
                  height={230}
                />
                <ReadoutPill
                  label={`${Math.round(demoDuration / 60)}m DEMO PASS`}
                  backgroundColor={GRAIN_COLORS.acidSky}
                />
                <View style={{ width: '100%' }}>
                  <PopSlider
                    min={60}
                    max={1200}
                    step={60}
                    value={demoDuration}
                    onChange={setDemoDuration}
                    fillColor={GRAIN_COLORS.acidSky}
                  />
                </View>
              </View>
            )}

            <PopButton
              label={demoUnlocked ? 'CONTINUE' : 'SKIP DEMO'}
              backgroundColor={
                demoUnlocked ? GRAIN_COLORS.tangerine : GRAIN_COLORS.surfaceIvory
              }
              textColor={demoUnlocked ? GRAIN_COLORS.white : GRAIN_COLORS.ink}
              style={{ width: '100%', marginTop: 14 }}
              onPress={() => setStep(5)}
            />
          </View>
        )}

        {/* STEP 5: Daily Limit Prompt */}
        {step === 5 && (
          <View style={styles.stepWrap}>
            <Text style={[popStyles.displayTitle, { textAlign: 'center' }]}>
              WHAT DO YOU WANT YOUR DAILY LIMIT TO BE?
            </Text>

            <SkiaSandClock
              remainingSeconds={dailyLimitSeconds}
              capSeconds={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
              sessions={[]}
              topSandColor={orbColor}
              width={186}
              height={240}
            />

            <ReadoutPill
              label={`${formatExactDuration(dailyLimitSeconds)} / DAY`}
              backgroundColor={GRAIN_COLORS.acidSky}
            />

            <View style={{ width: '100%', marginTop: 8 }}>
              <PopSlider
                min={GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS}
                max={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
                step={GRAIN_BOUNDS.DAILY_LIMIT_STEP_SECONDS}
                value={dailyLimitSeconds}
                onChange={(val) => {
                  if (!isReplay) setDailyLimitSeconds(val);
                }}
                fillColor={GRAIN_COLORS.acidSky}
              />
            </View>

            <PopButton
              label="LOCK DAILY LIMIT"
              style={{ width: '100%', marginTop: 16 }}
              onPress={() => setStep(6)}
            />
          </View>
        )}

        {/* STEP 6: Tone Selection (Roast vs Supportive) */}
        {step === 6 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>PICK YOUR VOICE</Text>
            <View style={styles.toneCardsRow}>
              <Pressable
                disabled={isReplay}
                onPress={() => setToneMode('roast')}
                style={{ flex: 1 }}
              >
                <PopCard
                  backgroundColor={
                    toneMode === 'roast'
                      ? '#FFF0E5'
                      : GRAIN_COLORS.surfaceIvory
                  }
                >
                  <TiltedSticker
                    label="ROAST"
                    backgroundColor={GRAIN_COLORS.tangerine}
                    textColor={GRAIN_COLORS.white}
                    angleDeg={-4}
                  />
                  <Text style={[popStyles.bodyBold, { marginTop: 12 }]}>
                    &ldquo;{PRESET_BLOCK_SCREENS[0]!.message}&rdquo;
                  </Text>
                </PopCard>
              </Pressable>

              <Pressable
                disabled={isReplay}
                onPress={() => setToneMode('supportive')}
                style={{ flex: 1 }}
              >
                <PopCard
                  backgroundColor={
                    toneMode === 'supportive'
                      ? '#E6F9FF'
                      : GRAIN_COLORS.surfaceIvory
                  }
                >
                  <TiltedSticker
                    label="SUPPORTIVE"
                    backgroundColor={GRAIN_COLORS.acidSky}
                    textColor={GRAIN_COLORS.ink}
                    angleDeg={4}
                  />
                  <Text style={[popStyles.bodyBold, { marginTop: 12 }]}>
                    &ldquo;{PRESET_BLOCK_SCREENS[3]!.message}&rdquo;
                  </Text>
                </PopCard>
              </Pressable>
            </View>

            <PopButton
              label="NEXT: BLOCKED APPS"
              style={{ width: '100%', marginTop: 18 }}
              onPress={() => setStep(7)}
            />
          </View>
        )}

        {/* STEP 7: Blocked Apps & Sites + Android Usage/Overlay Setup */}
        {step === 7 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>BLOCKED APPS & SITES</Text>
            <Text style={styles.pitchText}>
              Unlimited selection. Always private—your group never sees which
              apps you block.
            </Text>

            <TextInput
              value={appSearch}
              onChangeText={setAppSearch}
              placeholder={`Search installed phone apps (${filteredApps.length})...`}
              autoCapitalize="none"
              style={styles.input}
            />

            {appSearch.trim().length === 0 && filteredApps.length > 18 && (
              <Pressable onPress={() => setShowAllApps((prev) => !prev)}>
                <Text
                  style={[
                    popStyles.bodyBold,
                    { color: GRAIN_COLORS.tangerine, fontSize: 12 },
                  ]}
                >
                  {showAllApps ? 'SHOW FEWER APPS' : `SHOW ALL ${filteredApps.length} APPS`}
                </Text>
              </Pressable>
            )}

            <ScrollView
              nestedScrollEnabled
              style={{
                width: '100%',
                ...(displayedApps.length > 18 ? { maxHeight: 210 } : {}),
              }}
            >
              <View style={styles.chipGrid}>
                {displayedApps.map((app) => {
                  const active = selectedPackages.includes(app.packageName);
                  return (
                    <Pressable
                      key={app.packageName}
                      disabled={isReplay}
                      onPress={() =>
                        setSelectedPackages((prev) =>
                          active
                            ? prev.filter((p) => p !== app.packageName)
                            : [...prev, app.packageName]
                        )
                      }
                      style={[
                        styles.chip,
                        active && { backgroundColor: GRAIN_COLORS.tangerine },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && { color: GRAIN_COLORS.white },
                        ]}
                      >
                        {app.label}
                      </Text>
                    </Pressable>
                  );
                })}
                {displayedApps.length === 0 && (
                  <Text style={popStyles.bodyMuted}>
                    No installed apps match &ldquo;{appSearch}&rdquo;.
                  </Text>
                )}
              </View>
            </ScrollView>

            <View style={[styles.chipGrid, { marginTop: 10 }]}>
              {DEFAULT_SUGGESTED_DOMAINS.map((dom) => {
                const active = selectedDomains.includes(dom);
                return (
                  <Pressable
                    key={dom}
                    disabled={isReplay}
                    onPress={() =>
                      setSelectedDomains((prev) =>
                        active ? prev.filter((d) => d !== dom) : [...prev, dom]
                      )
                    }
                    style={[
                      styles.chip,
                      active && { backgroundColor: GRAIN_COLORS.acidSky },
                    ]}
                  >
                    <Text style={styles.chipText}>{dom}</Text>
                  </Pressable>
                );
              })}
            </View>

            <PopCard style={{ width: '100%', marginTop: 14 }}>
              <Text style={popStyles.sectionTitle}>ANDROID SHIELD PERMISSIONS</Text>
              <Text style={[popStyles.bodyMuted, { marginTop: 4, marginBottom: 10 }]}>
                Grain uses Usage Access + Draw Over Apps (never AccessibilityService).
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PopButton
                  label="USAGE ACCESS"
                  backgroundColor={GRAIN_COLORS.surfaceIvory}
                  textColor={GRAIN_COLORS.ink}
                  shadowOffset={2}
                  style={{ flex: 1 }}
                  textStyle={{ fontSize: 12 }}
                  onPress={() => shieldBridge.openUsageStatsSettings()}
                />
                <PopButton
                  label="OVERLAY"
                  backgroundColor={GRAIN_COLORS.surfaceIvory}
                  textColor={GRAIN_COLORS.ink}
                  shadowOffset={2}
                  style={{ flex: 1 }}
                  textStyle={{ fontSize: 12 }}
                  onPress={() => shieldBridge.openOverlaySettings()}
                />
              </View>
            </PopCard>

            <PopButton
              label="NEXT"
              style={{ width: '100%', marginTop: 16 }}
              onPress={() => setStep(8)}
            />
          </View>
        )}

        {/* STEP 8: Mandatory OS Notification Rationale */}
        {step === 8 && (
          <View style={styles.stepWrap}>
            <Text style={popStyles.displayTitle}>STAY IN THE LOOP</Text>
            <PopCard style={{ width: '100%', marginVertical: 14 }}>
              <Text style={popStyles.sectionTitle}>NOTIFICATIONS</Text>
              <Text style={[popStyles.bodyBold, { marginTop: 8, fontSize: 16 }]}>
                {PUSH_PERMISSION_RATIONALE}
              </Text>
              <Text style={[popStyles.bodyMuted, { marginTop: 8 }]}>
                Normal 10s unlocks stay silent in Group Chat. Push alerts fire
                only for Focus-Hour requests, group votes, and departures.
              </Text>
            </PopCard>

            <PopButton
              label="ALLOW NOTIFICATIONS & ENTER GRAIN"
              backgroundColor={GRAIN_COLORS.tangerine}
              textColor={GRAIN_COLORS.white}
              style={{ width: '100%' }}
              onPress={() => void handleFinish(true)}
            />
            <PopButton
              label="NOT NOW"
              backgroundColor={GRAIN_COLORS.surfaceIvory}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              style={{ width: '100%', marginTop: 10 }}
              onPress={() => void handleFinish(false)}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  progressSegment: {
    flex: 1,
    height: 10,
    borderRadius: GRAIN_RADII.pill,
    backgroundColor: GRAIN_COLORS.surfaceMuted,
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 36,
  },
  stepWrap: {
    alignItems: 'center',
    gap: 12,
  },
  pitchText: {
    fontFamily: POP_FONTS.body,
    fontSize: 15,
    fontWeight: '700',
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
    lineHeight: 21,
  },
  demoNotice: {
    backgroundColor: GRAIN_COLORS.marigold,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 10,
  },
  input: {
    width: '100%',
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: POP_FONTS.body,
    fontSize: 15,
    fontWeight: '700',
    color: GRAIN_COLORS.ink,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    marginTop: 6,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginVertical: 10,
  },
  presetCard: {
    width: '22%',
    minWidth: 64,
    paddingVertical: 5,
    borderRadius: 11,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    alignItems: 'center',
    gap: 2,
  },
  presetLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 10,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    textTransform: 'uppercase',
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: {
    borderWidth: 3,
  },
  beatTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  beatPill: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  beatPillText: {
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  beatCard: {
    alignItems: 'flex-start',
    gap: 10,
  },
  toneCardsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  chip: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: {
    fontFamily: POP_FONTS.body,
    fontSize: 13,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
  },
});
