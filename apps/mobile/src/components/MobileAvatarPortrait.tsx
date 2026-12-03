import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  GRAIN_COLORS,
  getAvatarPresetFromUrl,
  type AvatarPresetId,
} from '@grain/shared';

export function MobileAvatarPortrait({
  name,
  presetId,
  avatarUrl,
  size,
}: {
  name: string;
  presetId?: AvatarPresetId;
  avatarUrl?: string | null;
  size: number;
}) {
  const preset = presetId ?? getAvatarPresetFromUrl(avatarUrl, name);
  const ink = GRAIN_COLORS.ink;

  if (preset === 'maya') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path
          d="M14 54 C14 39, 17 20, 32 16 C47 20, 50 39, 50 54 Z"
          fill="#2B213A"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M19 64 C20 51, 25 48, 32 48 C39 48, 44 51, 45 64 Z"
          fill="#0094C6"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M19 30 C19 16, 45 16, 45 30 C45 43, 39 50, 32 50 C25 50, 19 43, 19 30 Z"
          fill="#FAD4C0"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M18 30 C19 18, 28 16, 32 23 C36 16, 45 18, 46 30 C43 24, 37 22, 32 25 C27 22, 21 24, 18 30 Z"
          fill="#2B213A"
          stroke={ink}
          strokeWidth={2}
        />
        <Circle cx="26" cy="34" r="4.2" fill="#FFFFFF" stroke={ink} strokeWidth={2} />
        <Circle cx="38" cy="34" r="4.2" fill="#FFFFFF" stroke={ink} strokeWidth={2} />
        <Path d="M30.2 34 L33.8 34" stroke={ink} strokeWidth={2} />
        <Circle cx="26" cy="34" r="1.4" fill={ink} />
        <Circle cx="38" cy="34" r="1.4" fill={ink} />
        <Path d="M27.5 41.5 Q32 45 36.5 41.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'leo') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path
          d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z"
          fill="#C2410C"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M19 31 C19 17, 45 17, 45 31 C45 43, 39 49, 32 49 C25 49, 19 43, 19 31 Z"
          fill="#FAD2B8"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M17 29 C15 20, 22 12, 32 13 C42 12, 49 20, 47 29 C45 23, 39 21, 32 22 C25 21, 19 23, 17 29 Z"
          fill="#F97316"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M20 35 C20 45, 25 51, 32 51 C39 51, 44 45, 44 35 C42 39, 38 41, 32 40 C26 41, 22 39, 20 35 Z"
          fill="#F97316"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Circle cx="26.5" cy="31" r="2" fill={ink} />
        <Circle cx="37.5" cy="31" r="2" fill={ink} />
        <Path d="M28 40.5 Q32 43.2 36 40.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'sam') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path
          d="M18 64 C19 52, 25 49, 32 49 C39 49, 45 52, 46 64 Z"
          fill="#1D4ED8"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M19 31 C19 17, 45 17, 45 31 C45 44, 39 50, 32 50 C25 50, 19 44, 19 31 Z"
          fill="#F9D5BD"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M18 28 C18 15, 29 12, 37 14 C44 16, 47 22, 45 28 C41 23, 33 21, 25 24 C21 25, 19 27, 18 28 Z"
          fill="#1D4ED8"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Circle cx="26.5" cy="33" r="2" fill={ink} />
        <Circle cx="37.5" cy="33" r="2" fill={ink} />
        <Path d="M27.5 41.5 Q32 44.5 36.5 41.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'kai') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path
          d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z"
          fill="#B45309"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M19 31 C19 17, 45 17, 45 31 C45 44, 39 50, 32 50 C25 50, 19 44, 19 31 Z"
          fill="#C67D53"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Path
          d="M18 27 C17 16, 25 11, 32 12 C39 11, 47 16, 46 27 C42 22, 37 21, 32 22 C27 21, 22 22, 18 27 Z"
          fill="#2B213A"
          stroke={ink}
          strokeWidth={2.5}
        />
        <Circle cx="26.5" cy="32.5" r="2" fill={ink} />
        <Circle cx="37.5" cy="32.5" r="2" fill={ink} />
        <Path d="M27.5 41 Q32 44.2 36.5 41" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'zoe') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z" fill="#10B981" stroke={ink} strokeWidth={2.5} />
        <Circle cx="18" cy="17" r="6" fill="#4C1D95" stroke={ink} strokeWidth={2.3} />
        <Circle cx="46" cy="17" r="6" fill="#4C1D95" stroke={ink} strokeWidth={2.3} />
        <Ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#F7D0B5" stroke={ink} strokeWidth={2.5} />
        <Path d="M19 28 C21 15, 29 14, 32 18 C35 14, 43 15, 45 28 C40 22, 24 22, 19 28 Z" fill="#4C1D95" stroke={ink} strokeWidth={2.3} />
        <Circle cx="26.5" cy="31" r="1.8" fill={ink} />
        <Circle cx="37.5" cy="31" r="1.8" fill={ink} />
        <Path d="M28 38.5 Q32 41.5 36 38.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'chloe') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d="M14 52 C12 30, 17 11, 32 11 C47 11, 52 30, 50 52 Z" fill="#9A3412" stroke={ink} strokeWidth={2.5} />
        <Path d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z" fill="#00C2FF" stroke={ink} strokeWidth={2.5} />
        <Ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#FDE0CE" stroke={ink} strokeWidth={2.5} />
        <Path d="M19 25 C22 14, 42 14, 45 25" stroke="#EC4899" strokeWidth={4} strokeLinecap="round" fill="none" />
        <Circle cx="26.5" cy="31.5" r="1.8" fill={ink} />
        <Circle cx="37.5" cy="31.5" r="1.8" fill={ink} />
        <Path d="M27.5 38.5 Q32 42.5 36.5 38.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  if (preset === 'nina') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Circle cx="15.5" cy="39" r="4.5" fill="#1E152A" stroke={ink} strokeWidth={2.2} />
        <Circle cx="15.5" cy="47" r="4" fill="#1E152A" stroke={ink} strokeWidth={2.2} />
        <Circle cx="48.5" cy="39" r="4.5" fill="#1E152A" stroke={ink} strokeWidth={2.2} />
        <Circle cx="48.5" cy="47" r="4" fill="#1E152A" stroke={ink} strokeWidth={2.2} />
        <Path d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z" fill="#F59E0B" stroke={ink} strokeWidth={2.5} />
        <Ellipse cx="32" cy="31.5" rx="13" ry="14" fill="#B97349" stroke={ink} strokeWidth={2.5} />
        <Path d="M17 26 C18 14, 25 10, 32 10 C39 10, 46 14, 47 26 Z" fill="#10B981" stroke={ink} strokeWidth={2.5} />
        <Rect x="17" y="21.5" width="30" height="6" rx="3" fill="#059669" stroke={ink} strokeWidth={2.1} />
        <Circle cx="26.5" cy="33" r="1.8" fill={ink} />
        <Circle cx="37.5" cy="33" r="1.8" fill={ink} />
        <Path d="M27.5 39.5 Q32 43 36.5 39.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path
        d="M18 64 C19 52, 24 49, 32 49 C40 49, 45 52, 46 64 Z"
        fill="#BE185D"
        stroke={ink}
        strokeWidth={2.5}
      />
      <Path
        d="M19 31 C19 17, 45 17, 45 31 C45 44, 39 50, 32 50 C25 50, 19 44, 19 31 Z"
        fill="#F4C7AA"
        stroke={ink}
        strokeWidth={2.5}
      />
      <Path
        d="M17 28 C18 15, 29 12, 36 13 C44 15, 47 21, 46 28 C41 21, 30 21, 17 28 Z"
        fill="#1E152A"
        stroke={ink}
        strokeWidth={2.5}
      />
      <Rect x="20" y="29.5" width="10" height="7" rx="2.5" fill="rgba(255,255,255,0.28)" stroke={ink} strokeWidth={2} />
      <Rect x="34" y="29.5" width="10" height="7" rx="2.5" fill="rgba(255,255,255,0.28)" stroke={ink} strokeWidth={2} />
      <Circle cx="25" cy="33" r="1.7" fill={ink} />
      <Circle cx="39" cy="33" r="1.7" fill={ink} />
      <Ellipse cx="23" cy="39" rx="2" ry="1.2" fill="#E87A7A" opacity={0.45} />
      <Ellipse cx="41" cy="39" rx="2" ry="1.2" fill="#E87A7A" opacity={0.45} />
      <Path d="M27.5 41.5 Q32 44.5 36.5 41.5" stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
