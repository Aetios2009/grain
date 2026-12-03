import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RoundedRect,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  GRAIN_TIMING,
  computeSandClockOrbs,
  formatExactDuration,
  getDefaultClockGeometry,
  hitTestOrb,
  type OrbSessionInput,
  type PlacedOrb,
} from '@grain/shared';
import { POP_FONTS, TiltedSticker } from '../styles/popZine';

export interface SkiaSandClockProps {
  remainingSeconds: number;
  capSeconds: number;
  sessions: readonly OrbSessionInput[];
  topSandColor?: string;
  width?: number;
  height?: number;
  isActivePass?: boolean;
  previewDrainSeconds?: number;
  holdEnabled?: boolean;
  holdDurationMs?: number;
  onHoldStateChange?: (holding: boolean, remainingHoldSeconds: number) => void;
  onHoldComplete?: () => void;
}

const STIPPLE_OFFSETS = [
  { dx: -0.22, dy: 0.72, r: 1.4 },
  { dx: 0.16, dy: 0.76, r: 1.3 },
  { dx: -0.09, dy: 0.83, r: 1.5 },
  { dx: 0.08, dy: 0.88, r: 1.3 },
  { dx: -0.18, dy: 0.62, r: 1.2 },
  { dx: 0.24, dy: 0.66, r: 1.2 },
  { dx: 0.0, dy: 0.93, r: 1.4 },
  { dx: -0.04, dy: 0.77, r: 1.2 },
] as const;

export function SkiaSandClock({
  remainingSeconds,
  capSeconds,
  sessions,
  topSandColor = GRAIN_COLORS.tangerine,
  width = 240,
  height = 310,
  isActivePass = false,
  previewDrainSeconds = 0,
  holdEnabled = false,
  holdDurationMs = GRAIN_TIMING.holdUnlockMs,
  onHoldStateChange,
  onHoldComplete,
}: SkiaSandClockProps) {
  const geom = useMemo(() => getDefaultClockGeometry(width, height), [width, height]);
  const placedOrbs = useMemo(() => computeSandClockOrbs(sessions, geom), [sessions, geom]);

  const [selectedOrb, setSelectedOrb] = useState<PlacedOrb | null>(null);
  const [holding, setHolding] = useState(false);
  const [holdProgressState, setHoldProgressState] = useState(0);
  const [showEarlySticker, setShowEarlySticker] = useState(false);
  const [showUnlockReady, setShowUnlockReady] = useState(false);
  const [rippleTick, setRippleTick] = useState(0);
  const [streamPhase, setStreamPhase] = useState(0);

  const holdProgressSV = useSharedValue(0);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const pressDownAnim = useRef(new Animated.Value(0)).current;
  const rippleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const earlyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pressStartMsRef = useRef<number>(0);
  const lastHapticSecRef = useRef<number>(-1);
  const completedHoldRef = useRef<boolean>(false);

  // Continuous stream animation while pass is active, slider drains, or holding
  const isPouring = isActivePass || previewDrainSeconds > 0 || holding;
  useEffect(() => {
    if (!isPouring) return;
    const id = setInterval(() => {
      setStreamPhase((p) => (p + 1) % 12);
    }, 80);
    return () => clearInterval(id);
  }, [isPouring]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
      if (rippleTimerRef.current) clearTimeout(rippleTimerRef.current);
      if (earlyTimerRef.current) clearTimeout(earlyTimerRef.current);
    };
  }, []);

  // Build deterministic Skia hourglass geometry paths matching packages/shared/sandClockLayout.ts
  const paths = useMemo(() => {
    const cx = geom.centerX;
    const topCapY = height * 0.05;
    const topGlassY = height * 0.09;
    const neckY = height * 0.5;
    const bottomGlassY = geom.bulbBottomY;
    const bottomCapY = height * 0.95;
    const maxW = geom.maxBulbHalfWidth;
    const neckW = geom.neckHalfWidth;

    const glassOutline = Skia.Path.Make();
    glassOutline.moveTo(cx - maxW * 0.9, topGlassY);
    glassOutline.cubicTo(
      cx - maxW * 1.05,
      topGlassY + (neckY - topGlassY) * 0.48,
      cx - neckW * 1.35,
      neckY - (neckY - topGlassY) * 0.25,
      cx - neckW,
      neckY
    );
    glassOutline.cubicTo(
      cx - neckW * 1.35,
      neckY + (bottomGlassY - neckY) * 0.25,
      cx - maxW * 1.05,
      bottomGlassY - (bottomGlassY - neckY) * 0.32,
      cx - maxW * 0.9,
      bottomGlassY
    );
    glassOutline.lineTo(cx + maxW * 0.9, bottomGlassY);
    glassOutline.cubicTo(
      cx + maxW * 1.05,
      bottomGlassY - (bottomGlassY - neckY) * 0.32,
      cx + neckW * 1.35,
      neckY + (bottomGlassY - neckY) * 0.25,
      cx + neckW,
      neckY
    );
    glassOutline.cubicTo(
      cx + neckW * 1.35,
      neckY - (neckY - topGlassY) * 0.25,
      cx + maxW * 1.05,
      topGlassY + (neckY - topGlassY) * 0.48,
      cx + maxW * 0.9,
      topGlassY
    );
    glassOutline.close();

    const topClip = Skia.Path.Make();
    topClip.moveTo(cx - maxW * 0.9, topGlassY);
    topClip.cubicTo(
      cx - maxW * 1.05,
      topGlassY + (neckY - topGlassY) * 0.48,
      cx - neckW * 1.35,
      neckY - (neckY - topGlassY) * 0.25,
      cx - neckW,
      neckY
    );
    topClip.lineTo(cx + neckW, neckY);
    topClip.cubicTo(
      cx + neckW * 1.35,
      neckY - (neckY - topGlassY) * 0.25,
      cx + maxW * 1.05,
      topGlassY + (neckY - topGlassY) * 0.48,
      cx + maxW * 0.9,
      topGlassY
    );
    topClip.close();

    const specularArc = Skia.Path.Make();
    specularArc.moveTo(cx - maxW * 0.72, topGlassY + 14);
    specularArc.cubicTo(
      cx - maxW * 0.78,
      topGlassY + (neckY - topGlassY) * 0.42,
      cx - neckW * 2.2,
      neckY - 26,
      cx - neckW * 1.5,
      neckY - 12
    );

    const lowerSpecular = Skia.Path.Make();
    lowerSpecular.moveTo(cx - neckW * 1.6, neckY + 16);
    lowerSpecular.cubicTo(
      cx - maxW * 0.76,
      neckY + (bottomGlassY - neckY) * 0.45,
      cx - maxW * 0.8,
      bottomGlassY - 22,
      cx - maxW * 0.72,
      bottomGlassY - 10
    );

    return {
      cx,
      topCapY,
      topGlassY,
      neckY,
      bottomGlassY,
      bottomCapY,
      maxW,
      neckW,
      glassOutline,
      topClip,
      specularArc,
      lowerSpecular,
    };
  }, [geom.bulbBottomY, geom.centerX, geom.maxBulbHalfWidth, geom.neckHalfWidth, height]);

  const effectiveRemaining = Math.max(0, remainingSeconds - previewDrainSeconds);
  const fillRatio =
    capSeconds > 0 ? Math.max(0, Math.min(1, effectiveRemaining / capSeconds)) : 0;

  const topSandPath = useMemo(() => {
    const p = Skia.Path.Make();
    if (fillRatio <= 0.005) return p;

    const topSpan = paths.neckY - paths.topGlassY;
    const sandTopY = paths.neckY - topSpan * (0.12 + fillRatio * 0.84);
    const rippleDepth = rippleTick > 0 ? 5.5 : holding ? 3.5 : 2.5;
    const funnelDip = holding ? 4.5 : 0;

    p.moveTo(0, sandTopY);
    p.quadTo(paths.cx * 0.5, sandTopY - rippleDepth, paths.cx, sandTopY + funnelDip);
    p.quadTo(paths.cx * 1.5, sandTopY + rippleDepth, width, sandTopY);
    p.lineTo(width, paths.neckY + 2);
    p.lineTo(0, paths.neckY + 2);
    p.close();
    return p;
  }, [fillRatio, holding, paths.cx, paths.neckY, paths.topGlassY, rippleTick, width]);

  const triggerQuickTapRipple = useCallback(() => {
    setRippleTick((t) => t + 1);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (rippleTimerRef.current) clearTimeout(rippleTimerRef.current);
    rippleTimerRef.current = setTimeout(() => {
      setRippleTick(0);
    }, GRAIN_TIMING.clockRippleMs);
  }, []);

  const triggerEarlyReleaseFeedback = useCallback(() => {
    setShowEarlySticker(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 4, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -4, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 4, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
    if (earlyTimerRef.current) clearTimeout(earlyTimerRef.current);
    earlyTimerRef.current = setTimeout(() => setShowEarlySticker(false), 1400);
  }, [shakeAnim]);

  const cancelHold = useCallback(
    (wasCompleted: boolean) => {
      if (holdTimerRef.current) {
        clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setHolding(false);
      onHoldStateChange?.(false, holdDurationMs / 1000);

      Animated.timing(pressDownAnim, {
        toValue: 0,
        duration: 90,
        useNativeDriver: true,
      }).start();

      if (!wasCompleted) {
        holdProgressSV.value = withTiming(0, { duration: GRAIN_TIMING.holdEarlySnapBackMs });
        setHoldProgressState(0);
      }
    },
    [holdDurationMs, holdProgressSV, onHoldStateChange, pressDownAnim]
  );

  const handlePressIn = useCallback(
    (evt: GestureResponderEvent) => {
      const { locationX, locationY } = evt.nativeEvent;
      const tappedOrb = hitTestOrb(locationX, locationY, placedOrbs, 6);
      if (tappedOrb) {
        setSelectedOrb(tappedOrb);
        void Haptics.selectionAsync();
        return;
      }
      setSelectedOrb(null);

      pressStartMsRef.current = Date.now();
      completedHoldRef.current = false;
      lastHapticSecRef.current = -1;

      if (!holdEnabled) {
        triggerQuickTapRipple();
        return;
      }

      setHolding(true);
      setShowEarlySticker(false);
      Animated.timing(pressDownAnim, {
        toValue: 2,
        duration: 90,
        useNativeDriver: true,
      }).start();

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      holdTimerRef.current = setInterval(() => {
        const elapsed = Date.now() - pressStartMsRef.current;
        const pct = Math.max(0, Math.min(1, elapsed / holdDurationMs));
        holdProgressSV.value = pct;
        setHoldProgressState(pct);

        const remainingSec = Math.max(0, (holdDurationMs - elapsed) / 1000);
        onHoldStateChange?.(true, remainingSec);

        const wholeSec = Math.floor(elapsed / GRAIN_TIMING.holdHapticIntervalMs);
        if (wholeSec > lastHapticSecRef.current && pct < 1) {
          lastHapticSecRef.current = wholeSec;
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }

        if (pct >= 1 && !completedHoldRef.current) {
          completedHoldRef.current = true;
          cancelHold(true);
          holdProgressSV.value = 0;
          setHoldProgressState(0);
          setShowUnlockReady(true);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setTimeout(() => {
            setShowUnlockReady(false);
            onHoldComplete?.();
          }, GRAIN_TIMING.unlockFlashMs);
        }
      }, 32);
    },
    [
      cancelHold,
      holdDurationMs,
      holdEnabled,
      holdProgressSV,
      onHoldComplete,
      onHoldStateChange,
      placedOrbs,
      pressDownAnim,
      triggerQuickTapRipple,
    ]
  );

  const handlePressOut = useCallback(() => {
    if (!holdEnabled) return;
    if (completedHoldRef.current) return;
    const elapsed = Date.now() - pressStartMsRef.current;
    cancelHold(false);
    if (elapsed < 220) {
      triggerQuickTapRipple();
    } else if (elapsed < holdDurationMs) {
      triggerEarlyReleaseFeedback();
    }
  }, [cancelHold, holdDurationMs, holdEnabled, triggerEarlyReleaseFeedback, triggerQuickTapRipple]);

  const sweepEnd = useDerivedValue(() => holdProgressSV.value, [holdProgressSV]);

  const capWidth = paths.maxW * 2.02;
  const capX = paths.cx - capWidth / 2;
  const capHeight = Math.max(10, height * 0.042);

  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityLabel="Grain Sand Clock"
        style={{ width, height }}
      >
        <Animated.View
          style={{
            width,
            height,
            transform: [{ translateX: shakeAnim }, { translateY: pressDownAnim }],
          }}
        >
          <Canvas style={{ width, height }}>
            {/* Base Cap 2px hard-offset shadow (collapses when held) */}
            {!holding && (
              <RoundedRect
                x={capX + 2}
                y={paths.bottomGlassY + 2}
                width={capWidth}
                height={capHeight}
                r={5}
                color={GRAIN_COLORS.ink}
              />
            )}

            {/* Glass body */}
            <Path path={paths.glassOutline} color={GRAIN_COLORS.glassBlue} style="fill" />

            {/* Top-bulb sand + dark stipple grain near funnel */}
            <Group clip={paths.topClip}>
              <Path path={topSandPath} color={topSandColor} style="fill" />
              {fillRatio > 0.06 &&
                STIPPLE_OFFSETS.map((dot, idx) => {
                  const dotX = paths.cx + dot.dx * paths.maxW * 0.7;
                  const dotY =
                    paths.topGlassY + (paths.neckY - paths.topGlassY) * dot.dy;
                  return (
                    <Circle
                      key={idx}
                      cx={dotX}
                      cy={dotY}
                      r={dot.r}
                      color={GRAIN_COLORS.ink}
                      opacity={0.35}
                    />
                  );
                })}
            </Group>

            {/* Active falling sand stream */}
            {isPouring && fillRatio > 0.01 && (
              <Group>
                {[0, 1, 2, 3, 4, 5].map((i) => {
                  const progress = ((streamPhase + i * 2) % 12) / 12;
                  const grainY =
                    paths.neckY + progress * (paths.bottomGlassY - paths.neckY - 18);
                  const jitterX = i % 2 === 0 ? -1.1 : 1.1;
                  return (
                    <Circle
                      key={i}
                      cx={paths.cx + jitterX}
                      cy={grainY}
                      r={1.9}
                      color={topSandColor}
                    />
                  );
                })}
              </Group>
            )}

            {/* Zero-bounce / zero-overlap 3D cel-shaded stacked bottom orbs */}
            {placedOrbs.map((orb) => (
              <Group key={orb.id}>
                <Circle cx={orb.x} cy={orb.y} r={orb.radius} color={orb.orbColor} />
                <Circle
                  cx={orb.x + orb.radius * 0.18}
                  cy={orb.y + orb.radius * 0.22}
                  r={orb.radius * 0.78}
                  color="rgba(30,21,42,0.20)"
                />
                <Circle
                  cx={orb.x - orb.radius * 0.14}
                  cy={orb.y - orb.radius * 0.16}
                  r={orb.radius * 0.72}
                  color={orb.orbColor}
                />
                <Circle
                  cx={orb.x}
                  cy={orb.y}
                  r={orb.radius}
                  color={GRAIN_COLORS.ink}
                  style="stroke"
                  strokeWidth={2.5}
                />
                <Circle
                  cx={orb.x - orb.radius * 0.34}
                  cy={orb.y - orb.radius * 0.34}
                  r={Math.max(1.8, orb.radius * 0.22)}
                  color={GRAIN_COLORS.white}
                />
              </Group>
            ))}

            {/* Crisp white glass specular arcs */}
            <Path
              path={paths.specularArc}
              color={GRAIN_COLORS.white}
              style="stroke"
              strokeWidth={3.5}
              strokeCap="round"
            />
            <Path
              path={paths.lowerSpecular}
              color={GRAIN_COLORS.white}
              style="stroke"
              strokeWidth={3}
              strokeCap="round"
            />

            {/* Primary 3px ink hourglass outline */}
            <Path
              path={paths.glassOutline}
              color={GRAIN_COLORS.ink}
              style="stroke"
              strokeWidth={3}
            />

            {/* Clockwise #FF5C00 -> #00C2FF sweep directly along glass outline during 10s hold */}
            {(holding || holdProgressState > 0) && (
              <Path
                path={paths.glassOutline}
                style="stroke"
                strokeWidth={5}
                strokeCap="round"
                start={0}
                end={sweepEnd}
              >
                <LinearGradient
                  start={vec(paths.cx - paths.maxW, paths.topGlassY)}
                  end={vec(paths.cx + paths.maxW, paths.bottomGlassY)}
                  colors={[GRAIN_COLORS.tangerine, GRAIN_COLORS.acidSky]}
                />
              </Path>
            )}

            {/* 3D Plum Top & Bottom Caps with bevel rim */}
            <RoundedRect
              x={capX}
              y={paths.topCapY}
              width={capWidth}
              height={capHeight}
              r={6}
              color="#2B213A"
            />
            <RoundedRect
              x={capX + 1.5}
              y={paths.topCapY + 1.5}
              width={capWidth - 3}
              height={Math.max(3, capHeight * 0.35)}
              r={4}
              color="rgba(255,255,255,0.14)"
            />
            <RoundedRect
              x={capX}
              y={paths.topCapY}
              width={capWidth}
              height={capHeight}
              r={6}
              color={GRAIN_COLORS.ink}
              style="stroke"
              strokeWidth={2.5}
            />
            <RoundedRect
              x={capX}
              y={paths.bottomGlassY}
              width={capWidth}
              height={capHeight}
              r={6}
              color="#2B213A"
            />
            <RoundedRect
              x={capX + 1.5}
              y={paths.bottomGlassY + 1.5}
              width={capWidth - 3}
              height={Math.max(3, capHeight * 0.35)}
              r={4}
              color="rgba(255,255,255,0.14)"
            />
            <RoundedRect
              x={capX}
              y={paths.bottomGlassY}
              width={capWidth}
              height={capHeight}
              r={6}
              color={GRAIN_COLORS.ink}
              style="stroke"
              strokeWidth={2.5}
            />
          </Canvas>
        </Animated.View>
      </Pressable>

      {/* Tilted early-release nudge sticker */}
      {showEarlySticker && (
        <View pointerEvents="none" style={styles.stickerFloat}>
          <TiltedSticker
            label={`HOLD FULL ${Math.round(holdDurationMs / 1000)}s`}
            backgroundColor={GRAIN_COLORS.marigold}
            textColor={GRAIN_COLORS.ink}
            angleDeg={-6}
          />
        </View>
      )}

      {/* Brief #00C2FF UNLOCK READY flash */}
      {showUnlockReady && (
        <View pointerEvents="none" style={styles.stickerFloat}>
          <TiltedSticker
            label="UNLOCK READY"
            backgroundColor={GRAIN_COLORS.acidSky}
            textColor={GRAIN_COLORS.ink}
            angleDeg={4}
          />
        </View>
      )}

      {/* Crisp 2px-bordered orb tap tooltip: [Member Name] • [Duration] */}
      {selectedOrb && (
        <Pressable
          onPress={() => setSelectedOrb(null)}
          style={[
            styles.orbTooltipWrap,
            {
              left: Math.max(8, Math.min(width - 156, selectedOrb.x - 70)),
              top: Math.max(12, selectedOrb.y - 44),
            },
          ]}
        >
          <View style={styles.orbTooltipShadow} />
          <View style={styles.orbTooltip}>
            <View style={[styles.orbDot, { backgroundColor: selectedOrb.orbColor }]} />
            <Text style={styles.orbTooltipText} numberOfLines={1}>
              {selectedOrb.memberName} • {formatExactDuration(selectedOrb.durationSeconds)}
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stickerFloat: {
    position: 'absolute',
    top: 14,
    right: 8,
  },
  orbTooltipWrap: {
    position: 'absolute',
    zIndex: 20,
  },
  orbTooltipShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    transform: [{ translateX: 3 }, { translateY: 3 }],
  },
  orbTooltip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    borderRadius: GRAIN_RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  orbDot: {
    width: 10,
    height: 10,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: GRAIN_COLORS.ink,
  },
  orbTooltipText: {
    fontFamily: POP_FONTS.body,
    fontSize: 12,
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
  },
});
