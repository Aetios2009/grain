import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { GRAIN_BORDERS, GRAIN_COLORS, GRAIN_RADII } from '@grain/shared';

export interface PopSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  fillColor?: string;
}

export function PopSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  fillColor = GRAIN_COLORS.acidSky,
}: PopSliderProps) {
  const [trackWidth, setTrackWidth] = useState(260);
  const trackWidthRef = useRef(260);
  const startValueRef = useRef(value);

  const clampAndStep = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    const stepped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, stepped));
  };

  const valueFromX = (x: number) => {
    const w = Math.max(1, trackWidthRef.current);
    const ratio = Math.max(0, Math.min(1, x / w));
    return clampAndStep(min + ratio * (max - min));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        startValueRef.current = valueFromX(evt.nativeEvent.locationX);
        onChange(startValueRef.current);
      },
      onPanResponderMove: (evt, gestureState) => {
        const w = Math.max(1, trackWidthRef.current);
        const deltaRatio = gestureState.dx / w;
        const next = clampAndStep(startValueRef.current + deltaRatio * (max - min));
        onChange(next);
      },
    })
  ).current;

  const span = Math.max(1, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));
  const thumbSize = 26;
  const thumbLeft = Math.max(0, Math.min(trackWidth - thumbSize, ratio * (trackWidth - thumbSize)));

  return (
    <View
      style={styles.wrapper}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) {
          trackWidthRef.current = w;
          setTrackWidth(w);
        }
      }}
      {...panResponder.panHandlers}
    >
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(ratio * 100)}%`,
              backgroundColor: fillColor,
            },
          ]}
        />
      </View>
      <View style={[styles.thumbWrap, { left: thumbLeft }]}>
        <View style={styles.thumbShadow} />
        <View style={styles.thumb} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 16,
    backgroundColor: GRAIN_COLORS.surfaceMuted,
    borderRadius: GRAIN_RADII.pill,
    borderWidth: GRAIN_BORDERS.secondary,
    borderColor: GRAIN_COLORS.ink,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  thumbWrap: {
    position: 'absolute',
    width: 26,
    height: 26,
    top: 5,
  },
  thumbShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: GRAIN_COLORS.ink,
    borderRadius: 9,
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
  },
});
