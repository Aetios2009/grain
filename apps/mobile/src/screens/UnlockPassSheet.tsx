import React, { useMemo, useState } from 'react';
import * as Haptics from 'expo-haptics';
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
  GRAIN_BORDERS,
  GRAIN_BOUNDS,
  GRAIN_COLORS,
  GRAIN_RADII,
  PRESET_EXCUSES,
  formatExactDuration,
  getMaxAvailablePassSeconds,
  type OrbSessionInput,
  type PresetExcuseId,
} from '@grain/shared';
import { PopSlider } from '../components/PopSlider';
import { SkiaSandClock } from '../components/SkiaSandClock';
import { useGrain } from '../services/grainStore';
import {
  POP_FONTS,
  PopButton,
  PopCard,
  ReadoutPill,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';

export interface UnlockPassSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted?: (mode: 'pass' | 'focus_request') => void;
}

export function UnlockPassSheet({
  visible,
  onClose,
  onSubmitted,
}: UnlockPassSheetProps) {
  const { state, inFocusHours, startPass, requestFocusUnlock } = useGrain();

  const maxAvailableSeconds = useMemo(() => {
    return Math.max(
      GRAIN_BOUNDS.MIN_PASS_SECONDS,
      getMaxAvailablePassSeconds(
        state.user.personal_remaining_seconds,
        state.group ? state.group.group_remaining_seconds : null
      )
    );
  }, [state.group, state.user.personal_remaining_seconds]);

  const [selectedSeconds, setSelectedSeconds] = useState<number>(60);
  const [selectedExcuse, setSelectedExcuse] = useState<PresetExcuseId>(
    PRESET_EXCUSES[0].id
  );
  const [customReason, setCustomReason] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  const clampedSeconds = Math.min(maxAvailableSeconds, Math.max(60, selectedSeconds));
  const mins = Math.round(clampedSeconds / 60);

  const personalOrbs: OrbSessionInput[] = useMemo(() => {
    return state.orbs
      .filter((o) => o.user_id === state.user.id)
      .map((o) => ({
        id: o.id,
        userId: o.user_id,
        memberName: state.user.display_name,
        orbColor: o.orb_color,
        durationSeconds: o.duration_seconds,
        createdAt: o.created_at,
      }));
  }, [state.orbs, state.user.display_name, state.user.id]);

  const groupOrbs: OrbSessionInput[] = useMemo(() => {
    return state.orbs.map((o) => ({
      id: o.id,
      userId: o.user_id,
      memberName: 'Group',
      orbColor: o.orb_color,
      durationSeconds: o.duration_seconds,
      createdAt: o.created_at,
    }));
  }, [state.orbs]);

  const handleConfirm = async () => {
    setErrorText(null);
    if (inFocusHours) {
      const res = await requestFocusUnlock(
        clampedSeconds,
        customReason.trim() ? 'focus_custom' : selectedExcuse,
        customReason.trim() || undefined
      );
      if (!res.ok) {
        setErrorText(res.error ?? 'Could not submit request.');
        return;
      }
      onClose();
      onSubmitted?.('focus_request');
      return;
    }

    const res = await startPass(
      clampedSeconds,
      selectedExcuse,
      customReason.trim() || undefined
    );
    if (!res.ok) {
      setErrorText(res.error ?? 'Could not start pass.');
      return;
    }
    onClose();
    onSubmitted?.('pass');
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <Text style={popStyles.displayTitle}>
                  {inFocusHours ? 'REQUEST TIME' : 'UNLOCK PASS'}
                </Text>
                <TiltedSticker
                  label={inFocusHours ? 'FOCUS HOURS' : `${mins}m PASS`}
                  backgroundColor={
                    inFocusHours ? GRAIN_COLORS.marigold : GRAIN_COLORS.acidSky
                  }
                  textColor={GRAIN_COLORS.ink}
                  angleDeg={6}
                />
              </View>
              <PopButton
                label="CANCEL"
                backgroundColor={GRAIN_COLORS.surfaceIvory}
                textColor={GRAIN_COLORS.ink}
                shadowOffset={2}
                contentStyle={{ paddingVertical: 6, paddingHorizontal: 12 }}
                textStyle={{ fontSize: 12 }}
                onPress={onClose}
              />
            </View>

            {/* Side-by-Side Live-Animated Dual Clocks */}
            <View style={styles.dualRow}>
              <PopCard style={{ flex: 1 }} contentStyle={styles.clockCardInner}>
                <Text style={styles.clockLabel}>PERSONAL</Text>
                <SkiaSandClock
                  remainingSeconds={state.user.personal_remaining_seconds}
                  capSeconds={state.user.daily_limit_seconds}
                  sessions={personalOrbs}
                  topSandColor={state.user.orb_color || GRAIN_COLORS.tangerine}
                  previewDrainSeconds={clampedSeconds}
                  width={126}
                  height={162}
                />
                <Text style={styles.clockRemain}>
                  {formatExactDuration(
                    Math.max(0, state.user.personal_remaining_seconds - clampedSeconds)
                  )}{' '}
                  LEFT
                </Text>
              </PopCard>

              {state.group && (
                <PopCard style={{ flex: 1 }} contentStyle={styles.clockCardInner}>
                  <Text style={styles.clockLabel}>GROUP TANK</Text>
                  <SkiaSandClock
                    remainingSeconds={state.group.group_remaining_seconds}
                    capSeconds={state.group.group_weekly_cap_seconds}
                    sessions={groupOrbs}
                    topSandColor={GRAIN_COLORS.acidSky}
                    previewDrainSeconds={clampedSeconds}
                    width={126}
                    height={162}
                  />
                  <Text style={styles.clockRemain}>
                    {formatExactDuration(
                      Math.max(0, state.group.group_remaining_seconds - clampedSeconds)
                    )}{' '}
                    LEFT
                  </Text>
                </PopCard>
              )}
            </View>

            {/* 1m - 20m Acid Sky Slider */}
            <View style={styles.sliderBox}>
              <ReadoutPill
                label={`${mins} MINUTE${mins === 1 ? '' : 'S'}`}
                backgroundColor={GRAIN_COLORS.acidSky}
              />
              <PopSlider
                min={GRAIN_BOUNDS.MIN_PASS_SECONDS}
                max={maxAvailableSeconds}
                step={GRAIN_BOUNDS.PASS_STEP_SECONDS}
                value={clampedSeconds}
                onChange={setSelectedSeconds}
                fillColor={GRAIN_COLORS.acidSky}
              />
            </View>

            {/* 5 Preset Excuses */}
            <Text style={[popStyles.sectionTitle, { marginTop: 10, marginBottom: 8 }]}>
              WHY ARE YOU UNLOCKING?
            </Text>
            <View style={styles.excuseList}>
              {PRESET_EXCUSES.map((ex) => {
                const active = selectedExcuse === ex.id && customReason.trim().length === 0;
                return (
                  <Pressable
                    key={ex.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setSelectedExcuse(ex.id);
                      setCustomReason('');
                    }}
                    style={[
                      styles.excuseChip,
                      active && { backgroundColor: GRAIN_COLORS.acidSky },
                    ]}
                  >
                    <Text style={styles.excuseText}>{ex.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Optional 120-char Custom Text + Emoji Input */}
            <View style={styles.customHeader}>
              <Text style={popStyles.bodyBold}>Or custom reason (optional)</Text>
              <Text style={popStyles.monoTabular}>
                {customReason.length}/{GRAIN_BOUNDS.MAX_EXCUSE_CHARS}
              </Text>
            </View>
            <TextInput
              value={customReason}
              onChangeText={(txt) =>
                setCustomReason(txt.slice(0, GRAIN_BOUNDS.MAX_EXCUSE_CHARS))
              }
              placeholder="Write a 120-char excuse + emojis..."
              placeholderTextColor={GRAIN_COLORS.mutedText}
              maxLength={GRAIN_BOUNDS.MAX_EXCUSE_CHARS}
              style={styles.customInput}
            />

            {errorText && <Text style={styles.errorText}>{errorText}</Text>}

            <PopButton
              label={inFocusHours ? `REQUEST ${mins}m TIME` : `START ${mins}m PASS`}
              backgroundColor={
                inFocusHours ? GRAIN_COLORS.acidSky : GRAIN_COLORS.tangerine
              }
              textColor={inFocusHours ? GRAIN_COLORS.ink : GRAIN_COLORS.white}
              onPress={() => void handleConfirm()}
              style={{ marginTop: 14, marginBottom: 12 }}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(30,21,42,0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '92%',
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: GRAIN_BORDERS.primary,
    borderLeftWidth: GRAIN_BORDERS.primary,
    borderRightWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dualRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  clockCardInner: {
    alignItems: 'center',
    padding: 10,
  },
  clockLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  clockRemain: {
    fontFamily: POP_FONTS.mono,
    fontVariant: ['tabular-nums'],
    fontSize: 12,
    fontWeight: '800',
    color: GRAIN_COLORS.mutedText,
    marginTop: 4,
  },
  sliderBox: {
    gap: 8,
    marginBottom: 8,
  },
  excuseList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  excuseChip: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  excuseText: {
    fontFamily: POP_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    color: GRAIN_COLORS.ink,
  },
  customHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  customInput: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '600',
    color: GRAIN_COLORS.ink,
  },
  errorText: {
    color: GRAIN_COLORS.crimson,
    fontWeight: '700',
    marginTop: 8,
  },
});
