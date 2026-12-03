export const GRAIN_BOUNDS = {
  MIN_DAILY_LIMIT_SECONDS: 1800, // 30 minutes
  MAX_DAILY_LIMIT_SECONDS: 14400, // 4 hours
  DAILY_LIMIT_STEP_SECONDS: 900, // 15 minute steps
  DEFAULT_DAILY_LIMIT_SECONDS: 3600, // 1 hour

  MIN_PASS_SECONDS: 60, // 1 minute
  MAX_PASS_SECONDS: 1200, // 20 minutes
  PASS_STEP_SECONDS: 60, // 1 minute steps

  SAFETY_FLOOR_SECONDS: 300, // 5 minutes (1x/day, untracked)

  MIN_GROUP_CAP_PERCENT: 50,
  MAX_GROUP_CAP_PERCENT: 80,
  DEFAULT_GROUP_CAP_PERCENT: 70,

  MIN_RATCHET_PERCENT: 0,
  MAX_RATCHET_PERCENT: 25,
  DEFAULT_RATCHET_PERCENT: 10,

  RATCHET_FLOOR_RATIO: 0.5, // 50% of starting daily limit
  RATCHET_MIN_FLOOR_SECONDS: 900, // never below 15m/day

  PRESET_SCREEN_COUNT: 3,
  MAX_CUSTOM_NOTES: 9,
  MAX_BLOCK_POOL_SIZE: 12,
  MAX_NOTE_CHARS: 120,
  MAX_EXCUSE_CHARS: 120,

  FOCUS_REQUEST_TTL_MS: 30 * 60 * 1000, // 30 minutes
  LEAVE_INACTIVITY_DAYS: 7,
  SOLO_GROUP_DISBAND_DAYS: 7,
} as const;

export const PRESET_EXCUSES = [
  { id: 'quick_dm', label: 'Quick DM / Reply' },
  { id: 'work_school', label: 'Work or School' },
  { id: 'looking_up', label: 'Looking Something Up' },
  { id: 'catch_up', label: 'Catch-up (Stories, Posts, etc.)' },
  { id: 'just_bored', label: 'Just Bored (No Excuse)' },
] as const;

export type PresetExcuseId = (typeof PRESET_EXCUSES)[number]['id'];
export type UnlockExcuseType = PresetExcuseId | 'focus_custom';

export interface MemeAssetMeta {
  key: string;
  filename: string;
  title: string;
  vibe: string;
}

export const MEME_MANIFEST: readonly MemeAssetMeta[] = [
  { key: '01_zuck_smile', filename: '01_zuck_smile.webp', title: 'Mark Zuckerberg awkward smile', vibe: 'I want your data. Keep holding that button.' },
  { key: '02_side_eye_chloe', filename: '02_side_eye_chloe.webp', title: 'Side-Eyeing Chloe', vibe: 'Pure skeptical judgment the instant you open a blocked app.' },
  { key: '03_disappointed_fan', filename: '03_disappointed_fan.webp', title: 'Disappointed Cricket Fan', vibe: 'Silent group disappointment staring straight back at you.' },
  { key: '04_doge_bonk', filename: '04_doge_bonk.webp', title: 'Cheems / Bonk Doge', vibe: 'Playful go-to-focus-jail anti-doomscroll energy.' },
  { key: '05_elmo_fire', filename: '05_elmo_fire.webp', title: 'Elmo Rise / Fire', vibe: 'Unhinged chaotic group-tank panic energy.' },
  { key: '06_kermit_tea', filename: '06_kermit_tea.webp', title: 'Kermit Sipping Tea', vibe: 'But thats none of my business roast-mode smugness.' },
  { key: '07_harold_pain', filename: '07_harold_pain.webp', title: 'Hide the Pain Harold', vibe: 'Forced smile while fighting the urge to scroll.' },
  { key: '08_spiderman_point', filename: '08_spiderman_point.webp', title: 'Spider-Man Pointing', vibe: 'Calling out everyone in the group for draining the tank.' },
  { key: '09_stonks_guy', filename: '09_stonks_guy.webp', title: 'Meme Man (Timeless)', vibe: 'Surreal Gen-Z irony for productivity / Roast screens.' },
  { key: '10_cat_stare', filename: '10_cat_stare.webp', title: 'Deadpan Judging Cat Stare', vibe: 'Blank, unblinking camera stare that breaks scrolling autopilot.' },
] as const;

export type MediaKey = (typeof MEME_MANIFEST)[number]['key'];

export interface PresetScreenDefinition {
  id: string;
  tone: 'roast' | 'supportive';
  pinnedMediaKey: MediaKey | null;
  message: string;
  attribution: string;
}

export const PRESET_BLOCK_SCREENS: readonly PresetScreenDefinition[] = [
  // Roast Mode (3 screens)
  {
    id: 'roast_1',
    tone: 'roast',
    pinnedMediaKey: '01_zuck_smile',
    message: 'I want your data. Keep holding that button.',
    attribution: '— Roast Mode',
  },
  {
    id: 'roast_2',
    tone: 'roast',
    pinnedMediaKey: null,
    message: 'Be honest: is this actually important, or are you just bored?',
    attribution: '— Roast Mode',
  },
  {
    id: 'roast_3',
    tone: 'roast',
    pinnedMediaKey: null,
    message: "You said 'just 5 minutes' last time too. Close it before you're stuck here.",
    attribution: '— Roast Mode',
  },
  // Supportive Mode (3 screens)
  {
    id: 'supportive_1',
    tone: 'supportive',
    pinnedMediaKey: null,
    message: "Pause for a breath. Whatever you opened this for probably isn't worth your sand.",
    attribution: '— Supportive Mode',
  },
  {
    id: 'supportive_2',
    tone: 'supportive',
    pinnedMediaKey: null,
    message: 'Take a second. Do you still actually want to open this?',
    attribution: '— Supportive Mode',
  },
  {
    id: 'supportive_3',
    tone: 'supportive',
    pinnedMediaKey: null,
    message: 'Future-you will be genuinely glad you closed this right now.',
    attribution: '— Supportive Mode',
  },
] as const;

export const DEFAULT_SUGGESTED_DOMAINS = [
  'instagram.com',
  'tiktok.com',
  'youtube.com',
  'x.com',
  'reddit.com',
] as const;

export const DEFAULT_SUGGESTED_ANDROID_APPS = [
  { packageName: 'com.instagram.android', label: 'Instagram' },
  { packageName: 'com.zhiliaoapp.musically', label: 'TikTok' },
  { packageName: 'com.google.android.youtube', label: 'YouTube' },
  { packageName: 'com.twitter.android', label: 'X (Twitter)' },
  { packageName: 'com.reddit.frontpage', label: 'Reddit' },
  { packageName: 'com.snapchat.android', label: 'Snapchat' },
] as const;

export const NOTIFICATION_RATIONALE = 'Used to receive and approve group requests.';

export const AVATAR_PRESETS = [
  { id: 'maya', label: 'Maya', gender: 'female' },
  { id: 'zoe', label: 'Zoe', gender: 'female' },
  { id: 'chloe', label: 'Chloe', gender: 'female' },
  { id: 'nina', label: 'Nina', gender: 'female' },
  { id: 'leo', label: 'Leo', gender: 'male' },
  { id: 'sam', label: 'Sam', gender: 'male' },
  { id: 'kai', label: 'Kai', gender: 'male' },
  { id: 'alex', label: 'Alex', gender: 'male' },
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESETS)[number]['id'];

export const AVATAR_PRESET_PREFIX = 'preset:';

export function toAvatarPresetUrl(id: AvatarPresetId): string {
  return `${AVATAR_PRESET_PREFIX}${id}`;
}

export function getAvatarPresetFromUrl(
  avatarUrl: string | null | undefined,
  fallbackName = 'Grain'
): AvatarPresetId {
  if (avatarUrl && avatarUrl.startsWith(AVATAR_PRESET_PREFIX)) {
    const raw = avatarUrl.slice(AVATAR_PRESET_PREFIX.length);
    const match = AVATAR_PRESETS.find((p) => p.id === raw);
    if (match) return match.id;
  }
  const lower = fallbackName.trim().toLowerCase();
  const byName = AVATAR_PRESETS.find((p) => lower.includes(p.id));
  if (byName) return byName.id;
  const sum = Array.from(lower).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_PRESETS[sum % AVATAR_PRESETS.length]!.id;
}

export const CHAT_MICROCOPY = {
  unlockLog(name: string, minutes: number, excuse: string): string {
    return `${name} unlocked for ${minutes}m — "${excuse}"`;
  },
  memberJoined(name: string): string {
    return `${name} joined the group.`;
  },
  memberLeft(name: string): string {
    return `${name} left the group. Invite code rotated.`;
  },
  memberUninstalled(name: string): string {
    return `${name} was removed (app uninstalled). Invite code rotated.`;
  },
  soloGroupDisbanded(): string {
    return 'Group disbanded after 7 days with 1 member.';
  },
  noteCapFull(name: string): string {
    return `${name}'s note pool is full (9/9). They'll need to delete a note first.`;
  },
  appSwapPrompt(name: string): string {
    return `${name} wants to change their blocked apps`;
  },
} as const;
