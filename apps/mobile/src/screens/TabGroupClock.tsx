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
import { SlidersHorizontal } from 'lucide-react-native';
import {
  GRAIN_BORDERS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  GRAIN_RADII,
  formatCountdown,
  formatDurationPill,
  type FocusHourWindow,
  type OrbSessionInput,
} from '@grain/shared';
import { PopSlider } from '../components/PopSlider';
import { SkiaSandClock } from '../components/SkiaSandClock';
import { useGrain, type GroupMemberProfile } from '../services/grainStore';
import {
  MemberAvatar,
  POP_FONTS,
  PopButton,
  PopCard,
  ReadoutPill,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';

export interface TabGroupClockProps {
  onOpenUnlockSheet: () => void;
  onOpenGroupSettings: () => void;
}

export function SoloCreateJoinView({ onDone }: { onDone?: () => void }) {
  const { createGroup, joinGroup } = useGrain();
  const [inviteCode, setInviteCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [capPercent, setCapPercent] = useState<number>(GRAIN_BOUNDS.DEFAULT_GROUP_CAP_PERCENT);
  const [ratchetPercent, setRatchetPercent] = useState<number>(
    GRAIN_BOUNDS.DEFAULT_RATCHET_PERCENT
  );
  const [enableFocusWindow, setEnableFocusWindow] = useState(true);

  const handleJoin = async () => {
    setJoinError(null);
    const res = await joinGroup(inviteCode);
    if (!res.ok) {
      setJoinError(res.error ?? 'Could not join group.');
    } else {
      onDone?.();
    }
  };

  const handleCreate = async () => {
    const focusHours: FocusHourWindow[] = enableFocusWindow
      ? [
          {
            id: 'focus-weekday',
            label: 'Weekday Focus',
            weekdays: [1, 2, 3, 4, 5],
            startMinutes: 9 * 60,
            endMinutes: 12 * 60,
          },
        ]
      : [];
    await createGroup({
      groupCapPercent: capPercent,
      weeklyRatchetPercent: ratchetPercent,
      focusHours,
    });
    onDone?.();
  };

  return (
    <ScrollView
      style={popStyles.screenCanvas}
      contentContainerStyle={styles.soloContent}
      showsVerticalScrollIndicator={false}
    >
      <Text style={popStyles.displayTitle}>GROUP CLOCK</Text>
      <Text style={[popStyles.bodyMuted, { marginTop: 4, marginBottom: 16 }]}>
        You can belong to 1 group at a time. No admins—every rule is shared.
      </Text>

      <PopCard style={{ marginBottom: 16 }}>
        <Text style={popStyles.sectionTitle}>JOIN WITH INVITE CODE</Text>
        <TextInput
          value={inviteCode}
          onChangeText={setInviteCode}
          placeholder="GRAIN-8K4P"
          placeholderTextColor={GRAIN_COLORS.mutedText}
          autoCapitalize="characters"
          style={styles.codeInput}
        />
        {joinError && <Text style={styles.errorText}>{joinError}</Text>}
        <PopButton
          label="JOIN GROUP"
          backgroundColor={GRAIN_COLORS.acidSky}
          textColor={GRAIN_COLORS.ink}
          onPress={() => void handleJoin()}
        />
      </PopCard>

      <PopCard>
        <Text style={popStyles.sectionTitle}>CREATE A GROUP</Text>
        <Text style={[popStyles.bodyBold, { marginTop: 10 }]}>
          Group Weekly Cap: {capPercent}% of combined daily limits
        </Text>
        <PopSlider
          min={GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT}
          max={GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT}
          step={5}
          value={capPercent}
          onChange={setCapPercent}
          fillColor={GRAIN_COLORS.acidSky}
        />

        <Text style={[popStyles.bodyBold, { marginTop: 10 }]}>
          Monday Shrink Ratchet: {ratchetPercent}%
        </Text>
        <PopSlider
          min={GRAIN_BOUNDS.MIN_RATCHET_PERCENT}
          max={GRAIN_BOUNDS.MAX_RATCHET_PERCENT}
          step={5}
          value={GRAIN_BOUNDS.MAX_RATCHET_PERCENT - ratchetPercent}
          onChange={(v) => setRatchetPercent(GRAIN_BOUNDS.MAX_RATCHET_PERCENT - v)}
          fillColor={GRAIN_COLORS.tangerine}
        />

        <Pressable
          onPress={() => setEnableFocusWindow((v) => !v)}
          style={styles.focusToggleRow}
        >
          <View
            style={[
              styles.checkbox,
              enableFocusWindow && { backgroundColor: GRAIN_COLORS.acidSky },
            ]}
          />
          <Text style={popStyles.bodyBold}>
            Weekday Focus Hours (Mon–Fri 09:00–12:00)
          </Text>
        </Pressable>

        <PopButton
          label="CREATE GROUP"
          backgroundColor={GRAIN_COLORS.tangerine}
          textColor={GRAIN_COLORS.white}
          onPress={() => void handleCreate()}
          style={{ marginTop: 14 }}
        />
      </PopCard>
    </ScrollView>
  );
}

export function TabGroupClock({ onOpenUnlockSheet, onOpenGroupSettings }: TabGroupClockProps) {
  const {
    state,
    inFocusHours,
    floorState,
    isFloorActive,
    remainingFloorSeconds,
    triggerSafetyFloor,
    stopSafetyFloorEarly,
    addNote,
  } = useGrain();
  const [selectedMember, setSelectedMember] = useState<GroupMemberProfile | null>(null);
  const [noteBody, setNoteBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [holdDisplaySec, setHoldDisplaySec] = useState<number | null>(null);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of state.members) {
      map.set(m.userId, m.displayName);
    }
    return map;
  }, [state.members]);

  const groupSessions: OrbSessionInput[] = useMemo(() => {
    return state.orbs.map((o) => ({
      id: o.id,
      userId: o.user_id,
      memberName: memberNameMap.get(o.user_id) ?? 'Member',
      orbColor: o.orb_color,
      durationSeconds: o.duration_seconds,
      createdAt: o.created_at,
    }));
  }, [memberNameMap, state.orbs]);

  if (!state.group) {
    return <SoloCreateJoinView />;
  }

  // Strip excludes your own avatar per DESIGN_AND_UI.md
  const otherMembers = state.members.filter((m) => m.userId !== state.user.id);
  const anyLive = state.members.some((m) => m.hasActivePass) || Boolean(state.activePass);

  const effectiveRemaining = Math.min(
    state.user.personal_remaining_seconds,
    state.group.group_remaining_seconds
  );
  const isOutOfSand = effectiveRemaining < 60;
  const canHold = !state.activePass && !isFloorActive && !isOutOfSand && !inFocusHours;

  const pillText =
    holdDisplaySec !== null
      ? `${holdDisplaySec.toFixed(1)}s`
      : isFloorActive
        ? `FLOOR ${formatCountdown(remainingFloorSeconds)}`
        : formatDurationPill(state.group.group_remaining_seconds, 'LEFT');

  const selectedMemberOrbs: OrbSessionInput[] = selectedMember
    ? groupSessions.filter((o) => o.userId === selectedMember.userId)
    : [];

  const handleSendMemberNote = async () => {
    if (!selectedMember) return;
    setNoteFeedback(null);
    const res = await addNote(selectedMember.userId, noteBody, isAnonymous);
    if (!res.ok) {
      setNoteFeedback({ ok: false, text: res.error ?? 'Could not send note.' });
      return;
    }
    setNoteBody('');
    setNoteFeedback({
      ok: true,
      text: `Note sent to ${selectedMember.displayName} (${
        isAnonymous ? '— Anonymous' : `— ${state.user.display_name}`
      }).`,
    });
  };

  return (
    <ScrollView
      style={popStyles.screenCanvas}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header: Centered GROUP CLOCK + tilted overlapping LIVE sticker + Group Settings button */}
      <View style={styles.header}>
        <View style={{ width: 34 }} />
        <View style={{ position: 'relative' }}>
          <Text style={popStyles.displayTitle}>GROUP CLOCK</Text>
          {(anyLive || isFloorActive) && (
            <TiltedSticker
              label={isFloorActive ? 'FLOOR' : 'LIVE'}
              backgroundColor={isFloorActive ? GRAIN_COLORS.marigold : GRAIN_COLORS.tangerine}
              textColor={isFloorActive ? GRAIN_COLORS.ink : GRAIN_COLORS.white}
              angleDeg={7}
              style={{ position: 'absolute', top: -8, right: -22 }}
            />
          )}
        </View>
        <Pressable
          accessibilityLabel="Group Settings"
          onPress={onOpenGroupSettings}
          style={styles.groupSettingsBtn}
        >
          <SlidersHorizontal size={16} strokeWidth={2.6} color={GRAIN_COLORS.ink} />
        </Pressable>
      </View>

      {/* Top Member Avatar Strip (Illustrated square cards + colored name pills matching mockup) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.stripContent}
      >
        {otherMembers.map((m) => (
          <MemberAvatar
            key={m.userId}
            displayName={m.displayName}
            orbColor={m.orbColor}
            avatarUrl={m.avatarUrl}
            size={62}
            showNamePill
            isLive={m.hasActivePass}
            onPress={() => {
              setSelectedMember(m);
              setNoteBody('');
              setNoteFeedback(null);
            }}
          />
        ))}
        {otherMembers.length === 0 && (
          <View style={styles.waitingCard}>
            <Text style={popStyles.bodyMuted}>
              Share invite code {state.group.invite_code} in Group Settings so teammates appear here.
            </Text>
          </View>
        )}
      </ScrollView>

      {isFloorActive && (
        <PopCard backgroundColor={GRAIN_COLORS.marigold} style={{ width: '100%', marginVertical: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[popStyles.bodyBold, { fontSize: 13 }]}>
              5M FLOOR ACTIVE • {formatCountdown(remainingFloorSeconds)}
            </Text>
            <PopButton
              label="STOP EARLY"
              backgroundColor={GRAIN_COLORS.surfaceIvory}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              contentStyle={{ paddingVertical: 5, paddingHorizontal: 10 }}
              textStyle={{ fontSize: 11 }}
              onPress={() => void stopSafetyFloorEarly()}
            />
          </View>
        </PopCard>
      )}

      {/* Main Unboxed Group Weekly Sand Clock */}
      <View style={styles.clockStage}>
        <SkiaSandClock
          remainingSeconds={
            isFloorActive && isOutOfSand
              ? remainingFloorSeconds
              : state.group.group_remaining_seconds
          }
          capSeconds={
            isFloorActive && isOutOfSand
              ? GRAIN_BOUNDS.SAFETY_FLOOR_SECONDS
              : state.group.group_weekly_cap_seconds
          }
          sessions={groupSessions}
          topSandColor={isFloorActive ? GRAIN_COLORS.marigold : GRAIN_COLORS.tangerine}
          width={254}
          height={326}
          isActivePass={anyLive || isFloorActive}
          holdEnabled={canHold}
          onHoldStateChange={(holding, remSec) => {
            setHoldDisplaySec(holding ? remSec : null);
          }}
          onHoldComplete={onOpenUnlockSheet}
        />
      </View>

      <ReadoutPill
        label={pillText}
        backgroundColor={
          holdDisplaySec !== null
            ? GRAIN_COLORS.tangerine
            : isFloorActive
              ? GRAIN_COLORS.marigold
              : GRAIN_COLORS.acidSky
        }
        textColor={holdDisplaySec !== null ? GRAIN_COLORS.white : GRAIN_COLORS.ink}
      />

      {isFloorActive ? (
        <Text style={styles.holdCaption}>
          SAFETY FLOOR RUNNING • STOP EARLY TO BANK REMAINING TIME
        </Text>
      ) : floorState.status === 'paused_remaining' ? (
        <View style={styles.focusWrap}>
          <PopButton
            label={`USE REST OF 5M FLOOR (${formatCountdown(floorState.remainingSeconds)} LEFT)`}
            backgroundColor={GRAIN_COLORS.marigold}
            textColor={GRAIN_COLORS.ink}
            onPress={() => void triggerSafetyFloor()}
          />
        </View>
      ) : isOutOfSand ? (
        <View style={styles.focusWrap}>
          <Text style={styles.holdCaption}>GROUP TANK EMPTY UNTIL MONDAY 00:00</Text>
          {floorState.status === 'available' && (
            <PopButton
              label="USE 5-MINUTE SAFETY FLOOR"
              backgroundColor={GRAIN_COLORS.marigold}
              textColor={GRAIN_COLORS.ink}
              onPress={() => void triggerSafetyFloor()}
            />
          )}
        </View>
      ) : inFocusHours && !state.activePass ? (
        <View style={styles.focusWrap}>
          <Text style={styles.holdCaption}>GROUP FOCUS HOURS ACTIVE</Text>
          <PopButton
            label="REQUEST TIME"
            backgroundColor={GRAIN_COLORS.acidSky}
            textColor={GRAIN_COLORS.ink}
            onPress={onOpenUnlockSheet}
          />
        </View>
      ) : (
        <Text style={styles.holdCaption}>
          TAP ANY MEMBER TO INSPECT • HOLD CLOCK 10s TO UNLOCK
        </Text>
      )}

      {/* Member Inspection Modal / Sheet */}
      <Modal
        visible={selectedMember !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedMember(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {selectedMember && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalMemberRow}>
                    <MemberAvatar
                      displayName={selectedMember.displayName}
                      orbColor={selectedMember.orbColor}
                      avatarUrl={selectedMember.avatarUrl}
                      size={48}
                    />
                    <View>
                      <Text style={popStyles.sectionTitle}>
                        {selectedMember.displayName}
                      </Text>
                      <Text style={popStyles.bodyMuted}>
                        Personal Streak: {selectedMember.personalStreak} DAYS 🔥
                      </Text>
                    </View>
                  </View>
                  <PopButton
                    label="CLOSE"
                    backgroundColor={GRAIN_COLORS.surfaceIvory}
                    textColor={GRAIN_COLORS.ink}
                    shadowOffset={2}
                    contentStyle={{ paddingVertical: 8, paddingHorizontal: 12 }}
                    onPress={() => setSelectedMember(null)}
                  />
                </View>

                <View style={styles.memberClockWrap}>
                  <SkiaSandClock
                    remainingSeconds={selectedMember.personalRemainingSeconds}
                    capSeconds={selectedMember.dailyLimitSeconds}
                    sessions={selectedMemberOrbs}
                    topSandColor={selectedMember.orbColor}
                    width={176}
                    height={224}
                  />
                  <ReadoutPill
                    label={formatDurationPill(
                      selectedMember.personalRemainingSeconds,
                      'LEFT TODAY'
                    )}
                    backgroundColor={GRAIN_COLORS.acidSky}
                  />
                </View>

                <PopCard style={{ marginTop: 14 }}>
                  <View style={styles.noteHeaderRow}>
                    <Text style={popStyles.sectionTitle}>SEND BLOCK-SCREEN NOTE</Text>
                    <Text style={popStyles.monoTabular}>
                      {noteBody.length}/{GRAIN_BOUNDS.MAX_NOTE_CHARS}
                    </Text>
                  </View>
                  <TextInput
                    value={noteBody}
                    onChangeText={(txt) =>
                      setNoteBody(txt.slice(0, GRAIN_BOUNDS.MAX_NOTE_CHARS))
                    }
                    placeholder="Write a note or roast (120 chars max)..."
                    placeholderTextColor={GRAIN_COLORS.mutedText}
                    multiline
                    maxLength={GRAIN_BOUNDS.MAX_NOTE_CHARS}
                    style={styles.noteInput}
                  />

                  <View style={styles.anonRow}>
                    <Pressable
                      onPress={() => setIsAnonymous(false)}
                      style={[
                        styles.togglePill,
                        !isAnonymous && { backgroundColor: GRAIN_COLORS.acidSky },
                      ]}
                    >
                      <Text style={styles.toggleText}>
                        — {state.user.display_name}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setIsAnonymous(true)}
                      style={[
                        styles.togglePill,
                        isAnonymous && { backgroundColor: GRAIN_COLORS.marigold },
                      ]}
                    >
                      <Text style={styles.toggleText}>— Anonymous</Text>
                    </Pressable>
                  </View>

                  {noteFeedback && (
                    <View
                      style={[
                        styles.feedbackBanner,
                        {
                          backgroundColor: noteFeedback.ok
                            ? GRAIN_COLORS.acidSky
                            : GRAIN_COLORS.marigold,
                        },
                      ]}
                    >
                      <Text style={popStyles.bodyBold}>{noteFeedback.text}</Text>
                    </View>
                  )}

                  <PopButton
                    label="SEND NOTE"
                    backgroundColor={GRAIN_COLORS.tangerine}
                    textColor={GRAIN_COLORS.white}
                    disabled={noteBody.trim().length === 0}
                    onPress={() => void handleSendMemberNote()}
                    style={{ marginTop: 10 }}
                  />
                </PopCard>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    alignItems: 'center',
  },
  soloContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  groupSettingsBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripScroll: {
    width: '100%',
    marginBottom: 4,
  },
  stripContent: {
    gap: 14,
    paddingVertical: 4,
    paddingRight: 12,
    alignItems: 'center',
  },
  waitingCard: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  clockStage: {
    marginVertical: 4,
    alignItems: 'center',
  },
  holdCaption: {
    marginTop: 12,
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
  },
  focusWrap: {
    width: '100%',
    marginTop: 10,
    gap: 10,
    alignItems: 'center',
  },
  codeInput: {
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: POP_FONTS.mono,
    fontSize: 18,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    marginVertical: 12,
  },
  errorText: {
    fontFamily: POP_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    color: GRAIN_COLORS.crimson,
    marginBottom: 8,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 21, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: GRAIN_BORDERS.primary,
    borderLeftWidth: GRAIN_BORDERS.primary,
    borderRightWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  memberClockWrap: {
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  noteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  noteInput: {
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    padding: 12,
    minHeight: 74,
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '600',
    color: GRAIN_COLORS.ink,
    textAlignVertical: 'top',
  },
  anonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  togglePill: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.surfaceMuted,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  toggleText: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
  },
  feedbackBanner: {
    marginTop: 10,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 10,
    padding: 10,
  },
});
