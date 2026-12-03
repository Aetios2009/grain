import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AVATAR_PRESETS,
  DEFAULT_SUGGESTED_DOMAINS,
  GRAIN_BORDERS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  GRAIN_RADII,
  MEMBER_SWATCHES,
  PRESET_BLOCK_SCREENS,
  formatExactDuration,
  getAvatarPresetFromUrl,
  getMonogramColorForHex,
  isTighteningGroupChange,
  isTighteningPersonalLimit,
  toAvatarPresetUrl,
  type AvatarPresetId,
  type FocusHourWindow,
} from '@grain/shared';
import { BlockScreenCard } from '../components/BlockScreenCard';
import { MobileAvatarPortrait } from '../components/MobileAvatarPortrait';
import { PopSlider } from '../components/PopSlider';
import { useGrain } from '../services/grainStore';
import { shieldBridge } from '../services/shieldBridge';
import {
  MemberAvatar,
  POP_FONTS,
  PopButton,
  PopCard,
  ReadoutPill,
  popStyles,
} from '../styles/popZine';

export interface SettingsViewProps {
  scope: 'personal' | 'group';
  onBack: () => void;
  onJumpToGroupTab: () => void;
}

export function SettingsView({ scope, onBack, onJumpToGroupTab }: SettingsViewProps) {
  const {
    state,
    floorState,
    updateProfile,
    requestDailyLimitChange,
    addBlockedItems,
    requestAppSwapVote,
    consumeAppSwapRemoval,
    addNote,
    deleteNote,
    updateGroupRules,
    requestLeaveGroup,
    triggerSafetyFloor,
    stopSafetyFloorEarly,
    rerollBlockScreen,
    resetOnboardingForPreview,
  } = useGrain();

  const [displayName, setDisplayName] = useState(state.user.display_name);
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>(() =>
    getAvatarPresetFromUrl(state.user.avatar_url, state.user.display_name)
  );
  const [draftLimit, setDraftLimit] = useState(state.user.daily_limit_seconds);
  const [appSearch, setAppSearch] = useState('');
  const [showAllApps, setShowAllApps] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [selfNoteText, setSelfNoteText] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const [draftGroupCap, setDraftGroupCap] = useState(
    state.group?.group_cap_percent ?? GRAIN_BOUNDS.DEFAULT_GROUP_CAP_PERCENT
  );
  const [draftRatchet, setDraftRatchet] = useState(
    state.group?.weekly_ratchet_percent ?? GRAIN_BOUNDS.DEFAULT_RATCHET_PERCENT
  );
  const [draftFocusHours, setDraftFocusHours] = useState<FocusHourWindow[]>(
    state.group?.group_focus_hours ?? []
  );
  const [editingFocusId, setEditingFocusId] = useState<string | null>(null);
  const [showNewFocusCreator, setShowNewFocusCreator] = useState(false);
  const [newFocusStart, setNewFocusStart] = useState(14 * 60);
  const [newFocusEnd, setNewFocusEnd] = useState(17 * 60);
  const [newFocusDays, setNewFocusDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showBlockPreview, setShowBlockPreview] = useState(false);

  const installedApps = useMemo(() => shieldBridge.getInstalledLaunchableApps(), []);
  const filteredApps = useMemo(
    () =>
      shieldBridge.mergeAndFilterApps(
        installedApps,
        state.privateSettings.blocked_android_packages,
        appSearch
      ),
    [installedApps, state.privateSettings.blocked_android_packages, appSearch]
  );
  const displayedApps =
    appSearch.trim().length > 0 || showAllApps
      ? filteredApps
      : filteredApps.slice(0, 18);
  const hasUsagePerm = shieldBridge.hasUsageStatsPermission();
  const hasOverlayPerm = shieldBridge.hasOverlayPermission();

  const isLoweringLimit = isTighteningPersonalLimit(
    state.user.daily_limit_seconds,
    draftLimit
  );
  const limitRuleLabel =
    draftLimit === state.user.daily_limit_seconds
      ? 'CURRENT DAILY LIMIT'
      : isLoweringLimit
        ? 'APPLIES IMMEDIATELY'
        : state.group
          ? 'REQUIRES 1 GROUP APPROVAL'
          : 'APPLIES NEXT MONDAY';

  const groupRulesTight = state.group
    ? isTighteningGroupChange(
        {
          groupCapPercent: state.group.group_cap_percent,
          weeklyRatchetPercent: state.group.weekly_ratchet_percent,
          focusHours: state.group.group_focus_hours,
        },
        {
          groupCapPercent: draftGroupCap,
          weeklyRatchetPercent: draftRatchet,
          focusHours: draftFocusHours,
        }
      )
    : true;

  const togglePackage = async (pkg: string) => {
    const isBlocked = state.privateSettings.blocked_android_packages.includes(pkg);
    if (!isBlocked) {
      await addBlockedItems([pkg], []);
      setStatusToast('App added to blocklist immediately.');
      return;
    }

    const nextPkgs = state.privateSettings.blocked_android_packages.filter((p) => p !== pkg);
    const res = await consumeAppSwapRemoval(nextPkgs, state.privateSettings.blocked_domains);
    setStatusToast(res.message);
  };

  const toggleDomain = async (domain: string) => {
    const clean = domain.trim().toLowerCase();
    if (!clean) return;
    const isBlocked = state.privateSettings.blocked_domains.includes(clean);
    if (!isBlocked) {
      await addBlockedItems([], [clean]);
      setStatusToast(`Added ${clean} immediately.`);
      return;
    }

    const nextDomains = state.privateSettings.blocked_domains.filter((d) => d !== clean);
    const res = await consumeAppSwapRemoval(
      state.privateSettings.blocked_android_packages,
      nextDomains
    );
    setStatusToast(res.message);
  };

  const handleAddSelfNote = async () => {
    setNoteError(null);
    const res = await addNote(state.user.id, selfNoteText, false);
    if (!res.ok) {
      setNoteError(res.error ?? 'Could not save note.');
    } else {
      setSelfNoteText('');
    }
  };

  const WEEKDAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const fmtHHMM = (mins: number) => {
    const c = Math.max(0, Math.min(23 * 60 + 59, Math.floor(mins)));
    return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
  };

  const handleCreateFocusWindow = () => {
    const start = Math.min(newFocusStart, Math.max(0, newFocusEnd - 15));
    const end = Math.max(newFocusEnd, start + 15);
    const id = `focus-${Date.now()}`;
    setDraftFocusHours((prev) => [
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
  };

  const updateFocusTimes = (id: string, nextStart: number, nextEnd: number) => {
    const safeStart = Math.max(0, Math.min(23 * 60 + 44, nextStart));
    const safeEnd = Math.max(safeStart + 15, Math.min(23 * 60 + 59, nextEnd));
    setDraftFocusHours((prev) =>
      prev.map((w) => (w.id === id ? { ...w, startMinutes: safeStart, endMinutes: safeEnd } : w))
    );
  };

  const toggleFocusDay = (id: string, day: number) => {
    setDraftFocusHours((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const has = w.weekdays.includes(day);
        const nextDays = has
          ? w.weekdays.length > 1
            ? w.weekdays.filter((d) => d !== day)
            : w.weekdays
          : [...w.weekdays, day].sort((a, b) => a - b);
        return { ...w, weekdays: nextDays };
      })
    );
  };

  const toneSample = PRESET_BLOCK_SCREENS.find((p) => p.tone === state.user.tone_mode)?.message;

  return (
    <View style={popStyles.screenCanvas}>
      {/* Header with ← BACK pill */}
      <View style={styles.header}>
        <PopButton
          label="← BACK"
          backgroundColor={GRAIN_COLORS.surfaceIvory}
          textColor={GRAIN_COLORS.ink}
          shadowOffset={2}
          contentStyle={{ paddingVertical: 8, paddingHorizontal: 14 }}
          onPress={onBack}
        />
        <Text style={popStyles.displayTitle}>
          {scope === 'group' ? 'GROUP SETTINGS' : 'SETTINGS'}
        </Text>
        <View style={{ width: 72 }} />
      </View>

      {statusToast && (
        <View style={styles.toastBanner}>
          <Text style={popStyles.bodyBold}>{statusToast}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {scope === 'personal' && (
          <>
            {/* 1. Profile & Identity Card */}
        <PopCard>
          <Text style={popStyles.sectionTitle}>PROFILE & IDENTITY</Text>
          <View style={styles.profileTopRow}>
            <MemberAvatar
              displayName={displayName || state.user.display_name}
              orbColor={state.user.orb_color}
              avatarUrl={toAvatarPresetUrl(avatarPreset)}
              size={64}
            />
            <View style={{ flex: 1, gap: 8 }}>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                onBlur={() => void updateProfile({ displayName })}
                placeholder="Display Name"
                maxLength={32}
                style={styles.textInput}
              />
              <PopButton
                label="SAVE NAME"
                backgroundColor={GRAIN_COLORS.acidSky}
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                contentStyle={{ paddingVertical: 6, paddingHorizontal: 10 }}
                textStyle={{ fontSize: 11 }}
                onPress={() => void updateProfile({ displayName })}
              />
            </View>
          </View>

          <View style={styles.presetGrid}>
            {AVATAR_PRESETS.map((preset) => {
              const selected = preset.id === avatarPreset;
              return (
                <Pressable
                  key={preset.id}
                  accessibilityLabel={`Select character ${preset.id}`}
                  onPress={() => {
                    setAvatarPreset(preset.id);
                    void updateProfile({ avatarUrl: toAvatarPresetUrl(preset.id) });
                  }}
                  style={[
                    styles.presetCard,
                    selected && { backgroundColor: state.user.orb_color },
                  ]}
                >
                  <MobileAvatarPortrait name={preset.label} presetId={preset.id} size={44} />
                </Pressable>
              );
            })}
          </View>

          <Text style={[popStyles.bodyBold, { marginTop: 12, marginBottom: 8 }]}>
            Sand / Orb Color (8 Swatches)
          </Text>
          <View style={styles.swatchRow}>
            {MEMBER_SWATCHES.map((swatch) => {
              const selected =
                state.user.orb_color.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <Pressable
                  key={swatch.id}
                  onPress={() => void updateProfile({ orbColor: swatch.hex })}
                  style={styles.swatchWrap}
                >
                  {selected && <View style={styles.swatchShadow} />}
                  <View
                    style={[
                      styles.swatchSquare,
                      { backgroundColor: swatch.hex },
                    ]}
                  >
                    {selected && (
                      <Text
                        style={{
                          fontWeight: '900',
                          color: getMonogramColorForHex(swatch.hex),
                        }}
                      >
                        ✓
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </PopCard>

        {/* 2. Daily Limit Card (30m - 4h) + Asymmetric Rule Indicator */}
        <PopCard>
          <View style={styles.rowBetween}>
            <Text style={popStyles.sectionTitle}>DAILY LIMIT</Text>
            <View
              style={[
                styles.ruleTag,
                {
                  backgroundColor: isLoweringLimit
                    ? GRAIN_COLORS.acidSky
                    : GRAIN_COLORS.marigold,
                },
              ]}
            >
              <Text style={styles.ruleTagText}>{limitRuleLabel}</Text>
            </View>
          </View>

          <View style={{ marginVertical: 10 }}>
            <ReadoutPill
              label={`${formatExactDuration(draftLimit)} / DAY`}
              backgroundColor={GRAIN_COLORS.acidSky}
            />
          </View>

          <PopSlider
            min={GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS}
            max={GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS}
            step={GRAIN_BOUNDS.DAILY_LIMIT_STEP_SECONDS}
            value={draftLimit}
            onChange={setDraftLimit}
            fillColor={GRAIN_COLORS.acidSky}
          />

          <PopButton
            label={
              isLoweringLimit
                ? 'APPLY DAILY LIMIT'
                : state.group
                  ? 'SUBMIT RAISE VOTE'
                  : 'SCHEDULE FOR MONDAY'
            }
            disabled={draftLimit === state.user.daily_limit_seconds}
            backgroundColor={
              isLoweringLimit ? GRAIN_COLORS.acidSky : GRAIN_COLORS.tangerine
            }
            textColor={isLoweringLimit ? GRAIN_COLORS.ink : GRAIN_COLORS.white}
            onPress={() =>
              void requestDailyLimitChange(draftLimit).then((r) =>
                setStatusToast(r.message)
              )
            }
            style={{ marginTop: 10 }}
          />
        </PopCard>

        {/* 3. Tone Mode Toggle + Block Screen Preview */}
        <PopCard>
          <Text style={popStyles.sectionTitle}>BLOCK SCREEN TONE</Text>
          <View style={styles.toneRow}>
            <PopButton
              label="ROAST MODE"
              backgroundColor={
                state.user.tone_mode === 'roast'
                  ? GRAIN_COLORS.tangerine
                  : GRAIN_COLORS.surfaceMuted
              }
              textColor={
                state.user.tone_mode === 'roast'
                  ? GRAIN_COLORS.white
                  : GRAIN_COLORS.ink
              }
              shadowOffset={2}
              style={{ flex: 1 }}
              onPress={() => void updateProfile({ toneMode: 'roast' })}
            />
            <PopButton
              label="SUPPORTIVE"
              backgroundColor={
                state.user.tone_mode === 'supportive'
                  ? GRAIN_COLORS.acidSky
                  : GRAIN_COLORS.surfaceMuted
              }
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              style={{ flex: 1 }}
              onPress={() => void updateProfile({ toneMode: 'supportive' })}
            />
          </View>
          <Text style={[popStyles.bodyMuted, { marginTop: 10 }]}>
            Preview: &ldquo;{toneSample}&rdquo;
          </Text>
          <PopButton
            label="PREVIEW BLOCK SCREEN"
            backgroundColor={GRAIN_COLORS.marigold}
            textColor={GRAIN_COLORS.ink}
            shadowOffset={2}
            style={{ marginTop: 10 }}
            onPress={() => {
              rerollBlockScreen();
              setShowBlockPreview(true);
            }}
          />
        </PopCard>

        {/* 4. Blocked Apps & Sites Manager + Android Shield Permissions */}
        <PopCard>
          <Text style={popStyles.sectionTitle}>BLOCKED APPS & SITES</Text>
          {state.group && (
            <View style={styles.swapNotice}>
              <Text style={popStyles.bodyBold}>
                Swapping/removing requires 1 group approval — app names stay private.
                {state.privateSettings.unlocked_swap_credits > 0
                  ? ` (${state.privateSettings.unlocked_swap_credits} swap credit ready)`
                  : ''}
              </Text>
              {state.privateSettings.unlocked_swap_credits === 0 && (
                <PopButton
                  label="REQUEST APP SWAP VOTE"
                  backgroundColor={GRAIN_COLORS.surfaceIvory}
                  textColor={GRAIN_COLORS.ink}
                  shadowOffset={2}
                  style={{ marginTop: 8 }}
                  onPress={() =>
                    void requestAppSwapVote().then((r) => setStatusToast(r.message))
                  }
                />
              )}
            </View>
          )}

          {/* Android Shield Service & OS Permissions */}
          <View style={styles.permBox}>
            <Text style={popStyles.bodyBold}>Android Shield Status</Text>
            <View style={styles.permRow}>
              <PopButton
                label={hasUsagePerm ? 'USAGE ACCESS ✓' : 'GRANT USAGE ACCESS'}
                backgroundColor={
                  hasUsagePerm ? GRAIN_COLORS.mint : GRAIN_COLORS.surfaceIvory
                }
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                style={{ flex: 1 }}
                textStyle={{ fontSize: 11 }}
                onPress={() => shieldBridge.openUsageStatsSettings()}
              />
              <PopButton
                label={hasOverlayPerm ? 'OVERLAY ✓' : 'GRANT OVERLAY'}
                backgroundColor={
                  hasOverlayPerm ? GRAIN_COLORS.mint : GRAIN_COLORS.surfaceIvory
                }
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                style={{ flex: 1 }}
                textStyle={{ fontSize: 11 }}
                onPress={() => shieldBridge.openOverlaySettings()}
              />
            </View>
            <PopButton
              label="START SHIELD SERVICE"
              backgroundColor={GRAIN_COLORS.acidSky}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              contentStyle={{ paddingVertical: 8 }}
              textStyle={{ fontSize: 12 }}
              onPress={() => {
                shieldBridge.startMonitorService();
                setStatusToast('Android UsageMonitorService started.');
              }}
            />
          </View>

          <View style={[styles.rowBetween, { marginTop: 10, marginBottom: 6 }]}>
            <Text style={popStyles.bodyBold}>
              Android Apps ({filteredApps.length})
            </Text>
            {appSearch.trim().length === 0 && filteredApps.length > 18 && (
              <Pressable onPress={() => setShowAllApps((prev) => !prev)}>
                <Text
                  style={[
                    popStyles.bodyBold,
                    { color: GRAIN_COLORS.tangerine, fontSize: 12 },
                  ]}
                >
                  {showAllApps ? 'SHOW COMPACT' : `SHOW ALL (${filteredApps.length})`}
                </Text>
              </Pressable>
            )}
          </View>
          <TextInput
            value={appSearch}
            onChangeText={setAppSearch}
            placeholder="Search installed phone apps..."
            autoCapitalize="none"
            style={[styles.textInput, { marginBottom: 8 }]}
          />
          <ScrollView
            nestedScrollEnabled
            style={
              displayedApps.length > 18 ? { maxHeight: 220 } : undefined
            }
          >
            <View style={styles.chipGrid}>
              {displayedApps.map((app) => {
                const active =
                  state.privateSettings.blocked_android_packages.includes(
                    app.packageName
                  );
                return (
                  <Pressable
                    key={app.packageName}
                    onPress={() => void togglePackage(app.packageName)}
                    style={[
                      styles.itemChip,
                      active && { backgroundColor: GRAIN_COLORS.tangerine },
                    ]}
                  >
                    <Text
                      style={[
                        styles.itemChipText,
                        active && { color: GRAIN_COLORS.white },
                      ]}
                    >
                      {active ? '🔒 ' : '+ '}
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

          <Text style={[popStyles.bodyBold, { marginTop: 12, marginBottom: 6 }]}>
            Blocked Domains
          </Text>
          <View style={styles.chipGrid}>
            {Array.from(
              new Set([
                ...DEFAULT_SUGGESTED_DOMAINS,
                ...state.privateSettings.blocked_domains,
              ])
            ).map((dom) => {
              const active = state.privateSettings.blocked_domains.includes(dom);
              return (
                <Pressable
                  key={dom}
                  onPress={() => void toggleDomain(dom)}
                  style={[
                    styles.itemChip,
                    active && { backgroundColor: GRAIN_COLORS.acidSky },
                  ]}
                >
                  <Text style={styles.itemChipText}>
                    {active ? '🔒 ' : '+ '}
                    {dom}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.addRow}>
            <TextInput
              value={newDomain}
              onChangeText={setNewDomain}
              placeholder="Add domain (e.g. threads.net)"
              autoCapitalize="none"
              style={[styles.textInput, { flex: 1 }]}
            />
            <PopButton
              label="ADD"
              backgroundColor={GRAIN_COLORS.tangerine}
              textColor={GRAIN_COLORS.white}
              shadowOffset={2}
              contentStyle={{ paddingVertical: 10, paddingHorizontal: 14 }}
              onPress={() => {
                if (!newDomain.trim()) return;
                void addBlockedItems([], [newDomain.trim().toLowerCase()]);
                setNewDomain('');
              }}
            />
          </View>
        </PopCard>

        {/* 5. Saved Block-Screen Notes (X / 9 Counter) */}
        <PopCard>
          <View style={styles.rowBetween}>
            <Text style={popStyles.sectionTitle}>SAVED BLOCK NOTES</Text>
            <Text style={popStyles.monoTabular}>
              {state.notes.length} / {GRAIN_BOUNDS.MAX_CUSTOM_NOTES}
            </Text>
          </View>

          <View style={{ gap: 8, marginTop: 10 }}>
            {state.notes.map((n) => {
              const attr =
                n.sender_id === state.user.id || !n.sender_id
                  ? '— Note to self'
                  : n.is_anonymous
                    ? '— Anonymous'
                    : `— ${n.sender_name ?? 'Group Member'}`;
              return (
                <View key={n.id} style={styles.noteRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={popStyles.bodyBold}>{n.body}</Text>
                    <Text style={popStyles.bodyMuted}>{attr}</Text>
                  </View>
                  <PopButton
                    label="DELETE"
                    backgroundColor={GRAIN_COLORS.crimsonSoft}
                    textColor={GRAIN_COLORS.ink}
                    shadowOffset={2}
                    contentStyle={{ paddingVertical: 6, paddingHorizontal: 10 }}
                    textStyle={{ fontSize: 11 }}
                    onPress={() => void deleteNote(n.id)}
                  />
                </View>
              );
            })}
          </View>

          <View style={{ marginTop: 12, gap: 8 }}>
            <TextInput
              value={selfNoteText}
              onChangeText={(t) =>
                setSelfNoteText(t.slice(0, GRAIN_BOUNDS.MAX_NOTE_CHARS))
              }
              editable={state.notes.length < GRAIN_BOUNDS.MAX_CUSTOM_NOTES}
              placeholder={
                state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES
                  ? '9/9 full — delete a note first'
                  : '+ Add note to self (120 chars max)...'
              }
              maxLength={GRAIN_BOUNDS.MAX_NOTE_CHARS}
              style={styles.textInput}
            />
            {noteError && (
              <Text style={{ color: GRAIN_COLORS.crimson, fontWeight: '700' }}>
                {noteError}
              </Text>
            )}
            <PopButton
              label="+ ADD NOTE TO SELF"
              disabled={
                state.notes.length >= GRAIN_BOUNDS.MAX_CUSTOM_NOTES ||
                selfNoteText.trim().length === 0
              }
              backgroundColor={GRAIN_COLORS.acidSky}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              onPress={() => void handleAddSelfNote()}
            />
          </View>
        </PopCard>

        {/* Quick Onboarding Replay Button for Local Testing */}
        <PopButton
          label="REPLAY 8-STEP ONBOARDING WIZARD"
          backgroundColor={GRAIN_COLORS.surfaceIvory}
          textColor={GRAIN_COLORS.ink}
          shadowOffset={2}
          onPress={resetOnboardingForPreview}
        />
        </>
        )}

        {/* Group Rules & Membership (Accessible ONLY from Group Clock) */}
        {scope === 'group' && !state.group && (
          <PopCard>
            <Text style={popStyles.sectionTitle}>NO GROUP YET</Text>
            <Text style={[popStyles.bodyMuted, { marginTop: 6 }]}>
              Create or join a group from the Group Clock tab to configure shared caps and focus
              hours.
            </Text>
          </PopCard>
        )}

        {scope === 'group' && state.group && (
          <PopCard>
            <Text style={popStyles.sectionTitle}>GROUP RULES & MEMBERSHIP</Text>
            <Text style={[popStyles.bodyBold, { marginTop: 10 }]}>
              Group Weekly Cap: {draftGroupCap}%
            </Text>
            <PopSlider
              min={GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}
              max={GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}
              step={5}
              value={draftGroupCap}
              onChange={setDraftGroupCap}
              fillColor={GRAIN_COLORS.acidSky}
            />
            <View style={styles.dirRow}>
              <Text style={styles.dirText}>← TIGHTER ({GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}%)</Text>
              <Text style={styles.dirText}>LOOSER ({GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}%) →</Text>
            </View>

            <Text style={[popStyles.bodyBold, { marginTop: 10 }]}>
              Monday Shrink Ratchet: {draftRatchet}%
            </Text>
            <PopSlider
              min={GRAIN_BOUNDS.MIN_RATCHET_PERCENT}
              max={GRAIN_BOUNDS.MAX_RATCHET_PERCENT}
              step={5}
              value={GRAIN_BOUNDS.MAX_RATCHET_PERCENT - draftRatchet}
              onChange={(val) => setDraftRatchet(GRAIN_BOUNDS.MAX_RATCHET_PERCENT - val)}
              fillColor={GRAIN_COLORS.tangerine}
            />
            <View style={styles.dirRow}>
              <Text style={styles.dirText}>← TIGHTER ({GRAIN_BOUNDS.MAX_RATCHET_PERCENT}%)</Text>
              <Text style={styles.dirText}>LOOSER ({GRAIN_BOUNDS.MIN_RATCHET_PERCENT}%) →</Text>
            </View>

            {/* Focus Hours Window Creator & Inline Editor */}
            <View style={styles.focusSectionHeader}>
              <Text style={popStyles.bodyBold}>FOCUS HOURS</Text>
              <PopButton
                label={showNewFocusCreator ? 'CANCEL' : '+ ADD WINDOW'}
                backgroundColor={GRAIN_COLORS.surfaceIvory}
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                contentStyle={{ paddingVertical: 5, paddingHorizontal: 10 }}
                textStyle={{ fontSize: 11 }}
                onPress={() => setShowNewFocusCreator((prev) => !prev)}
              />
            </View>

            {showNewFocusCreator && (
              <View style={styles.focusCreatorBox}>
                <Text style={[popStyles.bodyBold, { fontSize: 12 }]}>NEW FOCUS WINDOW</Text>
                <View style={styles.timeStepperRow}>
                  <View style={styles.timeStepperGroup}>
                    <PopButton label="-" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => setNewFocusStart((v) => Math.max(0, v - 30))} />
                    <Text style={styles.timeText}>{fmtHHMM(newFocusStart)}</Text>
                    <PopButton label="+" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => setNewFocusStart((v) => Math.min(newFocusEnd - 15, v + 30))} />
                  </View>
                  <Text style={popStyles.bodyBold}>TO</Text>
                  <View style={styles.timeStepperGroup}>
                    <PopButton label="-" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => setNewFocusEnd((v) => Math.max(newFocusStart + 15, v - 30))} />
                    <Text style={styles.timeText}>{fmtHHMM(newFocusEnd)}</Text>
                    <PopButton label="+" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => setNewFocusEnd((v) => Math.min(23 * 60 + 59, v + 30))} />
                  </View>
                </View>
                <View style={styles.dayRow}>
                  {WEEKDAYS_SHORT.map((lbl, idx) => {
                    const active = newFocusDays.includes(idx);
                    return (
                      <Pressable
                        key={idx}
                        onPress={() =>
                          setNewFocusDays((prev) =>
                            prev.includes(idx)
                              ? prev.length > 1
                                ? prev.filter((d) => d !== idx)
                                : prev
                              : [...prev, idx].sort((a, b) => a - b)
                          )
                        }
                        style={[
                          styles.dayPill,
                          active && { backgroundColor: GRAIN_COLORS.tangerine },
                        ]}
                      >
                        <Text style={[styles.dayPillText, active && { color: GRAIN_COLORS.white }]}>
                          {lbl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <PopButton
                  label="CREATE WINDOW"
                  backgroundColor={GRAIN_COLORS.tangerine}
                  textColor={GRAIN_COLORS.white}
                  shadowOffset={2}
                  onPress={handleCreateFocusWindow}
                />
              </View>
            )}

            {draftFocusHours.map((fh) => {
              const isEditing = editingFocusId === fh.id;
              return (
                <View key={fh.id} style={styles.focusWindowCard}>
                  <View style={styles.focusWindowHeader}>
                    <View>
                      <Text style={popStyles.bodyBold}>
                        {fmtHHMM(fh.startMinutes)} – {fmtHHMM(fh.endMinutes)}
                      </Text>
                      <Text style={[popStyles.bodyMuted, { fontSize: 11 }]}>
                        {fh.weekdays.map((w) => WEEKDAYS_SHORT[w]).join(' ')}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <PopButton
                        label={isEditing ? 'DONE' : 'EDIT'}
                        backgroundColor={GRAIN_COLORS.acidSky}
                        textColor={GRAIN_COLORS.ink}
                        shadowOffset={1}
                        contentStyle={{ paddingVertical: 4, paddingHorizontal: 8 }}
                        textStyle={{ fontSize: 11 }}
                        onPress={() => setEditingFocusId(isEditing ? null : fh.id)}
                      />
                      <PopButton
                        label="DEL"
                        backgroundColor={GRAIN_COLORS.surfaceIvory}
                        textColor={GRAIN_COLORS.ink}
                        shadowOffset={1}
                        contentStyle={{ paddingVertical: 4, paddingHorizontal: 8 }}
                        textStyle={{ fontSize: 11 }}
                        onPress={() =>
                          setDraftFocusHours((prev) => prev.filter((x) => x.id !== fh.id))
                        }
                      />
                    </View>
                  </View>

                  {isEditing && (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      <View style={styles.timeStepperRow}>
                        <View style={styles.timeStepperGroup}>
                          <PopButton label="-" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => updateFocusTimes(fh.id, fh.startMinutes - 30, fh.endMinutes)} />
                          <Text style={styles.timeText}>{fmtHHMM(fh.startMinutes)}</Text>
                          <PopButton label="+" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => updateFocusTimes(fh.id, fh.startMinutes + 30, fh.endMinutes)} />
                        </View>
                        <Text style={popStyles.bodyBold}>TO</Text>
                        <View style={styles.timeStepperGroup}>
                          <PopButton label="-" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => updateFocusTimes(fh.id, fh.startMinutes, fh.endMinutes - 30)} />
                          <Text style={styles.timeText}>{fmtHHMM(fh.endMinutes)}</Text>
                          <PopButton label="+" shadowOffset={1} contentStyle={styles.stepBtn} onPress={() => updateFocusTimes(fh.id, fh.startMinutes, fh.endMinutes + 30)} />
                        </View>
                      </View>
                      <View style={styles.dayRow}>
                        {WEEKDAYS_SHORT.map((lbl, idx) => {
                          const active = fh.weekdays.includes(idx);
                          return (
                            <Pressable
                              key={idx}
                              onPress={() => toggleFocusDay(fh.id, idx)}
                              style={[
                                styles.dayPill,
                                active && { backgroundColor: GRAIN_COLORS.acidSky },
                              ]}
                            >
                              <Text style={styles.dayPillText}>{lbl}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </View>
              );
            })}

            <PopButton
              label={
                groupRulesTight
                  ? 'APPLY TIGHTENED RULES'
                  : 'PROPOSE LOOSENING (MAJORITY VOTE)'
              }
              backgroundColor={
                groupRulesTight ? GRAIN_COLORS.acidSky : GRAIN_COLORS.marigold
              }
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              style={{ marginTop: 12 }}
              onPress={() =>
                void updateGroupRules({
                  groupCapPercent: draftGroupCap,
                  weeklyRatchetPercent: draftRatchet,
                  focusHours: draftFocusHours,
                }).then((r) => setStatusToast(r.message))
              }
            />

            {/* Invite Code Card */}
            <View style={styles.inviteBox}>
              <View>
                <Text style={popStyles.bodyMuted}>INVITE CODE</Text>
                <Text style={styles.inviteCode}>{state.group.invite_code}</Text>
              </View>
              <PopButton
                label="COPY CODE"
                backgroundColor={GRAIN_COLORS.surfaceIvory}
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                contentStyle={{ paddingVertical: 8, paddingHorizontal: 12 }}
                textStyle={{ fontSize: 12 }}
                onPress={() =>
                  setStatusToast(
                    `Invite code ${state.group?.invite_code} ready to share.`
                  )
                }
              />
            </View>
            <Text style={[popStyles.bodyMuted, { marginTop: 6 }]}>
              Auto-rotates if anyone leaves or uninstalls.
            </Text>

            <PopButton
              label="LEAVE GROUP"
              backgroundColor={GRAIN_COLORS.crimsonSoft}
              borderColor={GRAIN_COLORS.crimson}
              textColor={GRAIN_COLORS.crimson}
              shadowOffset={2}
              style={{ marginTop: 16 }}
              onPress={() => setShowLeaveConfirm(true)}
            />
          </PopCard>
        )}
      </ScrollView>

      {/* Leave Group Confirmation Modal */}
      <Modal
        visible={scope === 'group' && showLeaveConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLeaveConfirm(false)}
      >
        <View style={styles.modalBackdrop}>
          <PopCard style={{ width: '90%', maxWidth: 360 }}>
            <Text style={popStyles.sectionTitle}>LEAVE GROUP?</Text>
            <Text style={[popStyles.bodyMuted, { marginTop: 8, lineHeight: 19 }]}>
              Leaving requires a Tier-3 Majority vote (⌊N/2⌋ + 1). If members
              explicitly vote Reject, you stay in the group. If there are zero
              responses for 7 consecutive days, your leave auto-completes so
              you are never trapped in an abandoned group.
            </Text>
            <View style={styles.modalActions}>
              <PopButton
                label="CANCEL"
                backgroundColor={GRAIN_COLORS.surfaceIvory}
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                style={{ flex: 1 }}
                onPress={() => setShowLeaveConfirm(false)}
              />
              <PopButton
                label="REQUEST LEAVE"
                backgroundColor={GRAIN_COLORS.crimson}
                textColor={GRAIN_COLORS.white}
                shadowOffset={2}
                style={{ flex: 1 }}
                onPress={() => {
                  setShowLeaveConfirm(false);
                  void requestLeaveGroup().then((r) => setStatusToast(r.message));
                }}
              />
            </View>
          </PopCard>
        </View>
      </Modal>

      {/* In-App Block Screen Preview Modal */}
      <Modal
        visible={showBlockPreview}
        animationType="slide"
        onRequestClose={() => setShowBlockPreview(false)}
      >
        <View style={styles.blockPreviewScreen}>
          <View style={styles.previewHeader}>
            <Text style={popStyles.displayTitle}>GRAIN SHIELD</Text>
            <PopButton
              label="CLOSE"
              backgroundColor={GRAIN_COLORS.surfaceIvory}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              contentStyle={{ paddingVertical: 6, paddingHorizontal: 12 }}
              onPress={() => setShowBlockPreview(false)}
            />
          </View>
          <BlockScreenCard
            item={state.previewBlockScreen}
            floorState={floorState}
            onStartSafetyFloor={() => {
              void triggerSafetyFloor().then((r) => {
                setShowBlockPreview(false);
                if (!r.ok && r.error) setStatusToast(r.error);
              });
            }}
            onStopSafetyFloorEarly={() => {
              void stopSafetyFloorEarly();
            }}
            onOpenGrain={() => {
              setShowBlockPreview(false);
              if (state.group) onJumpToGroupTab();
              else onBack();
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  toastBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: GRAIN_COLORS.acidSky,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 10,
    padding: 10,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
    gap: 16,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 12,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  textInput: {
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    color: GRAIN_COLORS.ink,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatchWrap: {
    position: 'relative',
  },
  swatchShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GRAIN_COLORS.ink,
    borderRadius: 8,
    transform: [{ translateX: 3 }, { translateY: 3 }],
  },
  swatchSquare: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ruleTag: {
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  ruleTagText: {
    fontFamily: POP_FONTS.display,
    fontSize: 10,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  toneRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  swapNotice: {
    marginTop: 10,
    backgroundColor: GRAIN_COLORS.marigold,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 10,
  },
  permBox: {
    marginTop: 12,
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  permRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemChip: {
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  itemChipText: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 10,
  },
  focusToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
  },
  inviteBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 12,
  },
  inviteCode: {
    fontFamily: POP_FONTS.mono,
    fontSize: 18,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30,21,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  blockPreviewScreen: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.canvasCream,
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    marginBottom: 4,
  },
  presetCard: {
    width: '23%',
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    backgroundColor: GRAIN_COLORS.canvasCream,
    alignItems: 'center',
    gap: 2,
  },
  presetLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 9,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    textTransform: 'uppercase',
  },
  dirRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  dirText: {
    fontFamily: POP_FONTS.mono,
    fontSize: 10,
    fontWeight: '800',
    color: GRAIN_COLORS.mutedText,
  },
  focusSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  focusCreatorBox: {
    backgroundColor: GRAIN_COLORS.acidSky,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginBottom: 8,
  },
  focusWindowCard: {
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
  },
  focusWindowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  timeStepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  timeText: {
    fontFamily: POP_FONTS.mono,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  dayRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dayPill: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: GRAIN_COLORS.ink,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    alignItems: 'center',
  },
  dayPillText: {
    fontFamily: POP_FONTS.display,
    fontSize: 10,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
});
