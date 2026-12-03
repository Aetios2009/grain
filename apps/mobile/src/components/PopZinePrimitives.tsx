import React, { useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import {
  GRAIN_BORDERS,
  GRAIN_COLORS,
  GRAIN_RADII,
  GRAIN_SHADOWS,
  GRAIN_TIMING,
  getMonogramColorForHex,
} from '@grain/shared';

export const POP_FONTS = {
  display: Platform.select({
    ios: 'AvenirNextCondensed-Heavy',
    android: 'sans-serif-condensed',
    default: 'sans-serif-condensed',
  }),
  body: Platform.select({
    ios: 'AvenirNext-DemiBold',
    android: 'sans-serif-medium',
    default: 'sans-serif',
  }),
  mono: Platform.select({
    ios: 'Menlo-Bold',
    android: 'monospace',
    default: 'monospace',
  }),
} as const;

export const popStyles = StyleSheet.create({
  screenCanvas: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.canvasCream,
  },
  displayTitle: {
    fontFamily: POP_FONTS.display,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: GRAIN_COLORS.ink,
    textTransform: 'uppercase',
    lineHeight: 30,
  },
  sectionTitle: {
    fontFamily: POP_FONTS.display,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: GRAIN_COLORS.ink,
    textTransform: 'uppercase',
  },
  bodyBold: {
    fontFamily: POP_FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    color: GRAIN_COLORS.ink,
  },
  bodyMuted: {
    fontFamily: POP_FONTS.body,
    fontSize: 13,
    fontWeight: '600',
    color: GRAIN_COLORS.mutedText,
  },
  monoTabular: {
    fontFamily: POP_FONTS.mono,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    color: GRAIN_COLORS.ink,
  },
});

export function PaperGrainOverlay() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      <Svg width="100%" height="100%" style={{ opacity: 0.032 }}>
        <Defs>
          <Pattern id="grain-paper" width="16" height="16" patternUnits="userSpaceOnUse">
            <Circle cx="2" cy="3" r="0.9" fill={GRAIN_COLORS.ink} />
            <Circle cx="11" cy="5" r="0.7" fill={GRAIN_COLORS.ink} />
            <Circle cx="6" cy="12" r="0.8" fill={GRAIN_COLORS.ink} />
            <Circle cx="14" cy="14" r="0.6" fill={GRAIN_COLORS.ink} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#grain-paper)" />
      </Svg>
    </View>
  );
}

interface HardShadowBoxProps {
  children: React.ReactNode;
  offset?: number;
  radius?: number;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function PopCard({
  children,
  offset = GRAIN_SHADOWS.card,
  radius = GRAIN_RADII.card,
  backgroundColor = GRAIN_COLORS.surfaceIvory,
  borderColor = GRAIN_COLORS.ink,
  borderWidth = GRAIN_BORDERS.primary,
  style,
  contentStyle,
}: HardShadowBoxProps) {
  return (
    <View style={[{ position: 'relative' }, style]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: GRAIN_COLORS.ink,
            borderRadius: radius,
            transform: [{ translateX: offset }, { translateY: offset }],
          },
        ]}
      />
      <View
        style={[
          {
            backgroundColor,
            borderRadius: radius,
            borderWidth,
            borderColor,
            padding: 14,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

interface PopButtonProps {
  label?: string;
  children?: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  borderWidth?: number;
  shadowOffset?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export function PopButton({
  label,
  children,
  onPress,
  disabled = false,
  backgroundColor = GRAIN_COLORS.tangerine,
  textColor = GRAIN_COLORS.white,
  borderColor = GRAIN_COLORS.ink,
  borderWidth = GRAIN_BORDERS.primary,
  shadowOffset = GRAIN_SHADOWS.card,
  radius = GRAIN_RADII.button,
  style,
  contentStyle,
  textStyle,
  accessibilityLabel,
}: PopButtonProps) {
  const pressAnim = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(pressAnim, {
      toValue: 1,
      duration: GRAIN_TIMING.pressDownMs,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressAnim, {
      toValue: 0,
      duration: GRAIN_TIMING.pressDownMs,
      useNativeDriver: true,
    }).start();
  };

  const translateX = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, shadowOffset],
  });
  const translateY = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, shadowOffset],
  });

  const effectiveBg = disabled ? GRAIN_COLORS.surfaceMuted : backgroundColor;
  const effectiveText = disabled ? GRAIN_COLORS.mutedText : textColor;

  return (
    <View style={[{ position: 'relative' }, style]}>
      {!disabled && shadowOffset > 0 && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundColor: GRAIN_COLORS.ink,
              borderRadius: radius,
              transform: [{ translateX: shadowOffset }, { translateY: shadowOffset }],
            },
          ]}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <Animated.View
          style={[
            {
              backgroundColor: effectiveBg,
              borderRadius: radius,
              borderWidth,
              borderColor,
              paddingVertical: 12,
              paddingHorizontal: 16,
              alignItems: 'center',
              justifyContent: 'center',
              transform: disabled ? undefined : [{ translateX }, { translateY }],
            },
            contentStyle,
          ]}
        >
          {children ?? (
            <Text
              style={[
                {
                  fontFamily: POP_FONTS.display,
                  fontSize: 16,
                  fontWeight: '900',
                  letterSpacing: 0.2,
                  color: effectiveText,
                  textTransform: 'uppercase',
                },
                textStyle,
              ]}
            >
              {label}
            </Text>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

interface TiltedStickerProps {
  label: string;
  backgroundColor?: string;
  textColor?: string;
  angleDeg?: number;
  style?: StyleProp<ViewStyle>;
}

export function TiltedSticker({
  label,
  backgroundColor = GRAIN_COLORS.tangerine,
  textColor = GRAIN_COLORS.white,
  angleDeg = 7,
  style,
}: TiltedStickerProps) {
  return (
    <View
      style={[
        {
          backgroundColor,
          borderColor: GRAIN_COLORS.ink,
          borderWidth: GRAIN_BORDERS.secondary,
          borderRadius: GRAIN_RADII.pill,
          paddingHorizontal: 10,
          paddingVertical: 3,
          transform: [{ rotate: `${angleDeg}deg` }],
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: POP_FONTS.display,
          fontSize: 11,
          fontWeight: '900',
          color: textColor,
          textTransform: 'uppercase',
          letterSpacing: 0.4,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

interface ReadoutPillProps {
  label: string;
  backgroundColor?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function ReadoutPill({
  label,
  backgroundColor = GRAIN_COLORS.acidSky,
  textColor = GRAIN_COLORS.ink,
  style,
}: ReadoutPillProps) {
  return (
    <View style={[{ position: 'relative', alignSelf: 'center' }, style]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: GRAIN_COLORS.ink,
            borderRadius: GRAIN_RADII.pill,
            transform: [{ translateX: 3 }, { translateY: 3 }],
          },
        ]}
      />
      <View
        style={{
          backgroundColor,
          borderColor: GRAIN_COLORS.ink,
          borderWidth: GRAIN_BORDERS.primary,
          borderRadius: GRAIN_RADII.pill,
          paddingHorizontal: 18,
          paddingVertical: 7,
        }}
      >
        <Text
          style={{
            fontFamily: POP_FONTS.display,
            fontSize: 16,
            fontWeight: '900',
            fontVariant: ['tabular-nums'],
            color: textColor,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

interface MemberAvatarProps {
  displayName: string;
  orbColor: string;
  avatarUrl?: string | null;
  size?: number;
  showNamePill?: boolean;
  isLive?: boolean;
  onPress?: () => void;
}

export function MemberAvatar({
  displayName,
  orbColor,
  avatarUrl,
  size = 48,
  showNamePill = false,
  isLive = false,
  onPress,
}: MemberAvatarProps) {
  const monogram = (displayName.trim()[0] ?? 'G').toUpperCase();
  const monogramColor = getMonogramColorForHex(orbColor);
  const radius = size <= 36 ? GRAIN_RADII.avatarMin : GRAIN_RADII.avatar;

  const content = (
    <View style={{ alignItems: 'center', paddingBottom: showNamePill ? 9 : 0 }}>
      <View style={{ position: 'relative', width: size, height: size }}>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 2,
            left: 2,
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: GRAIN_COLORS.ink,
          }}
        />
        <View
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: orbColor,
            borderWidth: GRAIN_BORDERS.secondary,
            borderColor: GRAIN_COLORS.ink,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={{ width: size - 4, height: size - 4 }}
              resizeMode="cover"
            />
          ) : (
            <Text
              style={{
                fontFamily: POP_FONTS.display,
                fontSize: Math.round(size * 0.46),
                fontWeight: '900',
                color: monogramColor,
              }}
            >
              {monogram}
            </Text>
          )}
        </View>

        {isLive && (
          <View
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              width: 12,
              height: 12,
              borderRadius: 99,
              backgroundColor: GRAIN_COLORS.tangerine,
              borderWidth: 2,
              borderColor: GRAIN_COLORS.ink,
            }}
          />
        )}
      </View>

      {showNamePill && (
        <View
          style={{
            marginTop: -9,
            backgroundColor: GRAIN_COLORS.surfaceIvory,
            borderColor: GRAIN_COLORS.ink,
            borderWidth: GRAIN_BORDERS.micro,
            borderRadius: GRAIN_RADII.namePill,
            paddingHorizontal: 6,
            paddingVertical: 1,
            maxWidth: size + 16,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: POP_FONTS.display,
              fontSize: 10,
              fontWeight: '900',
              color: GRAIN_COLORS.ink,
              textTransform: 'uppercase',
            }}
          >
            {displayName}
          </Text>
        </View>
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} hitSlop={6}>
        {content}
      </Pressable>
    );
  }
  return content;
}
