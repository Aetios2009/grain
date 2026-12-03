export const GRAIN_COLORS = {
  // 60% Quiet Cream & Ink
  canvasCream: '#FAF7EE',
  surfaceIvory: '#FFFDF7',
  surfaceMuted: '#EAE4D3',
  ink: '#1E152A',
  mutedText: '#5C5468',

  // 30% Brand Chrome
  tangerine: '#FF5C00',
  acidSky: '#00C2FF',
  mint: '#10B981',
  marigold: '#F59E0B',
  crimson: '#EF4444',
  crimsonSoft: '#FFE4E6',
  glassBlue: '#E6F4FA',
  white: '#FFFFFF',
} as const;

export interface MemberSwatch {
  id: string;
  name: string;
  hex: string;
  monogramColor: '#1E152A' | '#FFFFFF';
}

// 10% Member Identity Palette (8 Curated Swatches tuned for #1E152A ink contrast)
export const MEMBER_SWATCHES: readonly MemberSwatch[] = [
  { id: 'acid_sky', name: 'Acid Sky', hex: '#00C2FF', monogramColor: '#1E152A' },
  { id: 'tangerine', name: 'Electric Tangerine', hex: '#FF5C00', monogramColor: '#1E152A' },
  { id: 'cobalt', name: 'Cobalt Blue', hex: '#2563EB', monogramColor: '#FFFFFF' },
  { id: 'marigold', name: 'Marigold', hex: '#F59E0B', monogramColor: '#1E152A' },
  { id: 'hot_pink', name: 'Hot Pink', hex: '#EC4899', monogramColor: '#1E152A' },
  { id: 'emerald', name: 'Emerald', hex: '#10B981', monogramColor: '#1E152A' },
  { id: 'violet', name: 'Electric Violet', hex: '#8B5CF6', monogramColor: '#FFFFFF' },
  { id: 'coral_red', name: 'Coral Red', hex: '#EF4444', monogramColor: '#1E152A' },
] as const;

export function getMonogramColorForHex(hex: string): '#1E152A' | '#FFFFFF' {
  const match = MEMBER_SWATCHES.find((s) => s.hex.toLowerCase() === hex.toLowerCase());
  return match?.monogramColor ?? '#1E152A';
}

export const GRAIN_BORDERS = {
  primary: 2.5,
  secondary: 2,
  micro: 1.5,
} as const;

export const GRAIN_SHADOWS = {
  hero: 4,
  card: 3,
  compact: 2,
} as const;

export const GRAIN_RADII = {
  card: 16,
  cardMin: 14,
  button: 14,
  buttonMin: 12,
  avatar: 10,
  avatarMin: 8,
  namePill: 5,
  pill: 9999,
} as const;

export const GRAIN_TIMING = {
  pressDownMs: 90,
  sheetMs: 180,
  tabSnapMs: 140,
  clockRippleMs: 160,
  holdUnlockMs: 10_000,
  holdHapticIntervalMs: 1_000,
  holdEarlySnapBackMs: 120,
  unlockFlashMs: 100,
  onboardingDemoHoldMs: 2_000,
} as const;

export const GRAIN_TYPOGRAPHY = {
  displayFontFamily: '"Anton", "Barlow Condensed", "Oswald", sans-serif',
  bodyFontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  monoFontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
} as const;
