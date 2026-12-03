import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  GRAIN_SHADOWS,
  MEME_MANIFEST,
  formatCountdown,
  type BlockScreenItem,
  type SafetyFloorState,
} from '@grain/shared';
import { getMemeAsset } from '../assets/memeMap';
import { POP_FONTS, PopButton, TiltedSticker } from '../styles/popZine';

export interface BlockScreenCardProps {
  item: BlockScreenItem;
  floorUsedToday?: boolean;
  floorState?: SafetyFloorState;
  onStartSafetyFloor: () => void;
  onStopSafetyFloorEarly?: () => void;
  onOpenGrain: () => void;
}

/**
 * Reusable 3-zone Pop-Zine BlockScreenItem matching the native Android
 * BlockOverlayManager and Desktop block.html specification.
 */
export function BlockScreenCard({
  item,
  floorUsedToday = false,
  floorState,
  onStartSafetyFloor,
  onStopSafetyFloorEarly,
  onOpenGrain,
}: BlockScreenCardProps) {
  const effectiveFloor: SafetyFloorState = floorState ?? {
    status: floorUsedToday ? 'exhausted' : 'available',
    remainingSeconds: floorUsedToday ? 0 : 300,
  };
  const isFloorActive = effectiveFloor.status === 'active';
  const isFloorPaused = effectiveFloor.status === 'paused_remaining';
  const isFloorExhausted = effectiveFloor.status === 'exhausted';
  const memeSource = getMemeAsset(item.mediaKey);
  const memeMeta = MEME_MANIFEST.find((m) => m.key === item.mediaKey);

  const stickerColor =
    item.sticker === 'SUPPORTIVE'
      ? GRAIN_COLORS.acidSky
      : item.sticker === 'NOTE'
        ? GRAIN_COLORS.marigold
        : GRAIN_COLORS.tangerine;
  const stickerTextColor =
    item.sticker === 'ROAST' ? GRAIN_COLORS.white : GRAIN_COLORS.ink;

  return (
    <View style={styles.container}>
      {/* Zone 1: #F59E0B Framed Meme Slot */}
      <View style={styles.mediaOuter}>
        <View style={styles.mediaShadow} />
        <View style={styles.mediaCard}>
          {memeSource ? (
            <Image source={memeSource} style={styles.memeImage} resizeMode="cover" />
          ) : (
            <View style={styles.memeFallback}>
              <Text style={styles.memeFallbackTitle}>
                {memeMeta?.title ?? item.mediaKey}
              </Text>
              <Text style={styles.memeFallbackSub}>
                Run `pnpm sync:memes` to bundle offline WebP
              </Text>
            </View>
          )}
          <TiltedSticker
            label={item.sticker}
            backgroundColor={stickerColor}
            textColor={stickerTextColor}
            angleDeg={7}
            style={styles.cornerSticker}
          />
        </View>
      </View>

      {/* Zone 2: Centered bold quote + muted attribution */}
      <View style={styles.quoteBlock}>
        <Text style={styles.quoteText}>{item.message}</Text>
        <Text style={styles.attributionText}>{item.attribution}</Text>
      </View>

      {/* Zone 3: Bottom 2 Stacked Action Buttons */}
      <View style={styles.actions}>
        {isFloorActive ? (
          <PopButton
            label={`STOP 5M FLOOR EARLY (${formatCountdown(effectiveFloor.remainingSeconds)})`}
            backgroundColor={GRAIN_COLORS.marigold}
            textColor={GRAIN_COLORS.ink}
            onPress={() => onStopSafetyFloorEarly?.()}
          />
        ) : (
          <PopButton
            label={
              isFloorExhausted
                ? '5-Minute Safety Floor • USED TODAY'
                : isFloorPaused
                  ? `Use Rest of 5m Floor (${formatCountdown(effectiveFloor.remainingSeconds)} left)`
                  : '5-Minute Safety Floor'
            }
            disabled={isFloorExhausted}
            backgroundColor={
              isFloorPaused ? GRAIN_COLORS.marigold : GRAIN_COLORS.surfaceIvory
            }
            textColor={GRAIN_COLORS.ink}
            onPress={onStartSafetyFloor}
          />
        )}
        <PopButton
          label="Open Grain"
          backgroundColor={GRAIN_COLORS.tangerine}
          textColor={GRAIN_COLORS.white}
          onPress={onOpenGrain}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 18,
  },
  mediaOuter: {
    position: 'relative',
    width: '100%',
    maxWidth: 300,
    aspectRatio: 1.12,
  },
  mediaShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.card,
    transform: [
      { translateX: GRAIN_SHADOWS.card },
      { translateY: GRAIN_SHADOWS.card },
    ],
  },
  mediaCard: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.marigold,
    borderRadius: GRAIN_RADII.card,
    borderWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    padding: 10,
    overflow: 'hidden',
  },
  memeImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    borderWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
  },
  memeFallback: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderRadius: 10,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  memeFallbackTitle: {
    fontFamily: POP_FONTS.display,
    fontSize: 18,
    fontWeight: '900',
    color: GRAIN_COLORS.ink,
    textAlign: 'center',
  },
  memeFallbackSub: {
    fontFamily: POP_FONTS.body,
    fontSize: 11,
    color: GRAIN_COLORS.mutedText,
    textAlign: 'center',
    marginTop: 6,
  },
  cornerSticker: {
    position: 'absolute',
    top: 14,
    right: 14,
  },
  quoteBlock: {
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  quoteText: {
    fontFamily: POP_FONTS.body,
    fontSize: 20,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
    textAlign: 'center',
    lineHeight: 26,
  },
  attributionText: {
    fontFamily: POP_FONTS.body,
    fontSize: 13,
    fontWeight: '700',
    color: GRAIN_COLORS.mutedText,
  },
  actions: {
    width: '100%',
    gap: 12,
  },
});
