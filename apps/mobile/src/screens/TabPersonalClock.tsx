import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  formatCountdown,
  formatDurationPill,
  type OrbSessionInput,
} from '@grain/shared';
import { SkiaSandClock } from '../components/SkiaSandClock';
import { useGrain } from '../services/grainStore';
import {
  MemberAvatar,
  POP_FONTS,
  PopButton,
  PopCard,
  ReadoutPill,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';

export interface TabPersonalClockProps {
  onOpenSettings: () => void;
  onOpenUnlockSheet: () => void;
}

export function TabPersonalClock({
  onOpenSettings,
  onOpenUnlockSheet,
}: TabPersonalClockProps) {
  const {
    state,
    inFocusHours,
    isFloorActive,
    remainingFloorSeconds,
    remainingPassSeconds,
    stopPassEarly,
  } = useGrain();

  const [holdDisplaySec, setHoldDisplaySec] = useState<number | null>(null);

  const personalTodaySessions: OrbSessionInput[] = useMemo(() => {
    return state.orbs
      .filter((o) => o.user_id === state.user.id)
      .map((o) => ({
        id: o.id,
        userId: o.user_id,
        memberName: state.user.display_name,
        orbColor: state.user.orb_color,
        durationSeconds: o.duration_seconds,
        createdAt: o.created_at,
      }));
  }, [state.orbs, state.user.display_name, state.user.id, state.user.orb_color]);

  const effectiveRemaining = Math.min(
    state.user.personal_remaining_seconds,
    state.group ? state.group.group_remaining_seconds : state.user.personal_remaining_seconds
  );
  const isOutOfSand = effectiveRemaining < 60;
  const canHold = !state.activePass && !isOutOfSand && !inFocusHours;

  const pillText =
    holdDisplaySec !== null
      ? `${holdDisplaySec.toFixed(1)}s`
      : formatDurationPill(state.user.personal_remaining_seconds, 'LEFT TODAY');

  return (
    <ScrollView
      style={popStyles.screenCanvas}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header: PERSONAL + own 34x34 square color-framed avatar (Settings entry, no gear icon) */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={popStyles.displayTitle}>PERSONAL</Text>
          {state.mode === 'demo' && (
            <TiltedSticker
              label="PREVIEW"
              backgroundColor={GRAIN_COLORS.marigold}
              textColor={GRAIN_COLORS.ink}
              angleDeg={-6}
            />
          )}
        </View>
        <MemberAvatar
          displayName={state.user.display_name}
          orbColor={state.user.orb_color}
          avatarUrl={state.user.avatar_url}
          size={34}
          onPress={onOpenSettings}
        />
      </View>

      {/* Active Pass Sticky Banner */}
      {state.activePass && (
        <PopCard backgroundColor={GRAIN_COLORS.tangerine} style={styles.bannerWrap}>
          <View style={styles.activePassRow}>
            <View>
              <Text style={styles.activePassLabel}>ACTIVE PASS</Text>
              <Text style={styles.activePassTimer}>
                {formatCountdown(remainingPassSeconds)}
              </Text>
            </View>
            <PopButton
              label="STOP EARLY"
              backgroundColor={GRAIN_COLORS.surfaceIvory}
              textColor={GRAIN_COLORS.ink}
              shadowOffset={2}
              onPress={() => void stopPassEarly()}
            />
          </View>
        </PopCard>
      )}

      {/* Untracked Full-Color 5-Minute Safety Floor Countdown Pill */}
      {isFloorActive && (
        <View style={styles.floorPillRow}>
          <ReadoutPill
            label={`${formatCountdown(remainingFloorSeconds)} • 5M SAFETY FLOOR`}
            backgroundColor={GRAIN_COLORS.marigold}
            textColor={GRAIN_COLORS.ink}
          />
        </View>
      )}

      {/* Unboxed Personal Daily Sand Clock */}
      <View style={styles.clockStage}>
        <SkiaSandClock
          remainingSeconds={state.user.personal_remaining_seconds}
          capSeconds={state.user.daily_limit_seconds}
          sessions={personalTodaySessions}
          topSandColor={state.user.orb_color || GRAIN_COLORS.tangerine}
          width={246}
          height={318}
          isActivePass={Boolean(state.activePass)}
          holdEnabled={canHold}
          onHoldStateChange={(isHolding, remSec) => {
            setHoldDisplaySec(isHolding ? remSec : null);
          }}
          onHoldComplete={onOpenUnlockSheet}
        />
      </View>

      {/* Readout Pill / Out-of-Sand Banner */}
      {isOutOfSand && !state.activePass ? (
        <View style={styles.outOfSandBox}>
          <Text style={styles.outOfSandText}>
            {state.group && state.group.group_remaining_seconds < 60
              ? 'OUT OF GROUP SAND — RESETS MONDAY 00:00'
              : 'OUT OF SAND — RESETS AT 00:00'}
          </Text>
        </View>
      ) : (
        <ReadoutPill
          label={pillText}
          backgroundColor={
            holdDisplaySec !== null ? GRAIN_COLORS.tangerine : GRAIN_COLORS.acidSky
          }
          textColor={holdDisplaySec !== null ? GRAIN_COLORS.white : GRAIN_COLORS.ink}
        />
      )}

      {/* Subtle Hold Caption or Focus-Hour Request CTA */}
      {inFocusHours && !state.activePass && !isOutOfSand ? (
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
          {state.activePass
            ? 'PASS ACTIVE • TAP STOP EARLY TO REFUND UNUSED SECONDS'
            : isOutOfSand
              ? 'ONLY YOUR 1x/DAY 5-MINUTE SAFETY FLOOR REMAINS ON BLOCK SCREEN'
              : 'HOLD CLOCK 10s TO UNLOCK'}
        </Text>
      )}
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
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerWrap: {
    width: '100%',
    marginBottom: 12,
  },
  activePassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activePassLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.white,
    letterSpacing: 0.6,
  },
  activePassTimer: {
    fontFamily: POP_FONTS.mono,
    fontVariant: ['tabular-nums'],
    fontSize: 28,
    fontWeight: '900',
    color: GRAIN_COLORS.white,
  },
  floorPillRow: {
    marginBottom: 10,
  },
  clockStage: {
    marginVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holdCaption: {
    marginTop: 14,
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
  },
  focusWrap: {
    width: '100%',
    marginTop: 12,
    gap: 10,
    alignItems: 'center',
  },
  outOfSandBox: {
    backgroundColor: GRAIN_COLORS.surfaceMuted,
    borderWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  outOfSandText: {
    fontFamily: POP_FONTS.display,
    fontSize: 13,
    fontWeight: '900',
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
  },
});
