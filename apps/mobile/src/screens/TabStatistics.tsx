import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  aggregateMemberStats,
  formatExactDuration,
  type StatsTimeframe,
} from '@grain/shared';
import { useGrain } from '../services/grainStore';
import {
  MemberAvatar,
  POP_FONTS,
  PopCard,
  TiltedSticker,
  popStyles,
} from '../styles/popZine';

const TIMEFRAMES: Array<{ id: StatsTimeframe; label: string }> = [
  { id: 'today', label: 'TODAY' },
  { id: 'week', label: 'WEEK' },
  { id: 'month', label: 'MONTH' },
  { id: 'all', label: 'ALL' },
];

export function TabStatistics() {
  const { state } = useGrain();
  const [timeframe, setTimeframe] = useState<StatsTimeframe>('week');

  const isSolo = !state.group;
  const tz = state.group?.timezone ?? state.user.timezone;

  const ranked = useMemo(() => {
    const memberProfiles = state.members.map((m) => ({
      userId: m.userId,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      orbColor: m.orbColor,
    }));
    return aggregateMemberStats(memberProfiles, state.orbs, timeframe, tz);
  }, [state.members, state.orbs, timeframe, tz]);

  const maxSeconds = Math.max(
    60,
    ...ranked.map((r) => r.totalSeconds)
  );

  return (
    <ScrollView
      style={popStyles.screenCanvas}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header: STATISTICS (or PERSONAL STATS when solo) + tilted Acid Sky timeframe sticker */}
      <View style={styles.header}>
        <Text style={popStyles.displayTitle}>
          {isSolo ? 'PERSONAL STATS' : 'STATISTICS'}
        </Text>
        <TiltedSticker
          label={timeframe.toUpperCase()}
          backgroundColor={GRAIN_COLORS.acidSky}
          textColor={GRAIN_COLORS.ink}
          angleDeg={6}
        />
      </View>

      {/* Timeframe Segmented Row */}
      <View style={styles.timeframeRow}>
        {TIMEFRAMES.map((tf) => {
          const active = timeframe === tf.id;
          return (
            <Pressable
              key={tf.id}
              onPress={() => setTimeframe(tf.id)}
              style={styles.tfWrap}
            >
              {active && <View style={styles.tfShadow} />}
              <View style={[styles.tfPill, active && styles.tfPillActive]}>
                <Text style={styles.tfText}>{tf.label}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Constant Streak Cards Side-by-Side */}
      <View style={styles.streakRow}>
        <PopCard
          backgroundColor={GRAIN_COLORS.marigold}
          style={{ flex: 1 }}
        >
          <Text style={styles.streakLabel}>PERSONAL STREAK</Text>
          <Text style={styles.streakValue}>
            {state.user.personal_streak} DAYS 🔥
          </Text>
        </PopCard>

        {!isSolo && state.group && (
          <PopCard
            backgroundColor={GRAIN_COLORS.acidSky}
            style={{ flex: 1 }}
          >
            <Text style={styles.streakLabel}>GROUP STREAK</Text>
            <Text style={styles.streakValue}>
              {state.group.group_streak} WKS ⚡
            </Text>
          </PopCard>
        )}
      </View>

      {/* Creative Ranked Member Comparison Cards (least-to-most time unlocked) */}
      <Text style={[popStyles.sectionTitle, { marginTop: 18, marginBottom: 10 }]}>
        {isSolo ? 'UNLOCKED TIME' : 'RANKED COMPARISON (LEAST USED FIRST)'}
      </Text>

      <View style={styles.rankList}>
        {ranked.map((row) => {
          const fillPct = Math.max(
            6,
            Math.round((row.totalSeconds / maxSeconds) * 100)
          );
          return (
            <PopCard key={row.userId} style={{ width: '100%' }}>
              <View style={styles.rankTopRow}>
                <View style={styles.rankLeft}>
                  <Text style={styles.rankIndex}>#{row.rank}</Text>
                  <MemberAvatar
                    displayName={row.displayName}
                    orbColor={row.orbColor}
                    avatarUrl={row.avatarUrl}
                    size={38}
                  />
                  <View>
                    <View style={styles.nameBadgeRow}>
                      <Text style={popStyles.bodyBold}>{row.displayName}</Text>
                      {row.isLeastUsed && !isSolo && (
                        <View style={styles.leastUsedBadge}>
                          <Text style={styles.leastUsedText}>LEAST USED</Text>
                        </View>
                      )}
                    </View>
                    <Text style={popStyles.bodyMuted}>
                      {row.sessionCount} {row.sessionCount === 1 ? 'session' : 'sessions'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.durationText}>
                  {formatExactDuration(row.totalSeconds)}
                </Text>
              </View>

              <View style={styles.track}>
                <View
                  style={[
                    styles.trackFill,
                    {
                      width: `${fillPct}%`,
                      backgroundColor: row.orbColor,
                    },
                  ]}
                />
              </View>
            </PopCard>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  timeframeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tfWrap: {
    flex: 1,
    position: 'relative',
  },
  tfShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  tfPill: {
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tfPillActive: {
    backgroundColor: GRAIN_COLORS.acidSky,
  },
  tfText: {
    fontFamily: POP_FONTS.display,
    fontSize: 12,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  streakRow: {
    flexDirection: 'row',
    gap: 12,
  },
  streakLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 11,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    letterSpacing: 0.4,
  },
  streakValue: {
    fontFamily: POP_FONTS.display,
    fontSize: 24,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    marginTop: 4,
  },
  rankList: {
    gap: 12,
  },
  rankTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  rankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rankIndex: {
    fontFamily: POP_FONTS.display,
    fontSize: 20,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    width: 28,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  leastUsedBadge: {
    backgroundColor: GRAIN_COLORS.mint,
    borderWidth: GRAIN_BORDERS.micro,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  leastUsedText: {
    fontFamily: POP_FONTS.display,
    fontSize: 10,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  durationText: {
    fontFamily: POP_FONTS.mono,
    fontVariant: ['tabular-nums'],
    fontSize: 16,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
  },
  track: {
    height: 14,
    backgroundColor: GRAIN_COLORS.surfaceMuted,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
  },
});
