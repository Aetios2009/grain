import { z } from 'zod';
import { GRAIN_BOUNDS, MEME_MANIFEST, PRESET_EXCUSES } from './constants';

export const ToneModeSchema = z.enum(['roast', 'supportive']);
export type ToneMode = z.infer<typeof ToneModeSchema>;

export const FocusHourWindowSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(40).optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1), // 0 = Sun ... 6 = Sat
  startMinutes: z.number().int().min(0).max(1439), // minutes from 00:00
  endMinutes: z.number().int().min(1).max(1440), // minutes from 00:00 (supports overnight if end <= start? Keep strictly same-day or wrap cleanly)
});
export type FocusHourWindow = z.infer<typeof FocusHourWindowSchema>;

export const UserSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string().min(1).max(32),
  orb_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  avatar_url: z.string().max(256).nullable(),
  timezone: z.string().min(1),
  daily_limit_seconds: z
    .number()
    .int()
    .min(GRAIN_BOUNDS.RATCHET_MIN_FLOOR_SECONDS)
    .max(GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS),
  starting_daily_limit_seconds: z
    .number()
    .int()
    .min(GRAIN_BOUNDS.MIN_DAILY_LIMIT_SECONDS)
    .max(GRAIN_BOUNDS.MAX_DAILY_LIMIT_SECONDS),
  personal_remaining_seconds: z.number().int().min(0),
  personal_reset_date: z.string(), // YYYY-MM-DD
  floor_used_date: z.string().nullable(),
  floor_remaining_seconds: z.number().int().min(0).max(300).default(300),
  tone_mode: ToneModeSchema,
  personal_streak: z.number().int().min(0),
  pending_daily_limit_seconds: z.number().int().nullable().optional(),
  pending_daily_limit_effective_monday: z.string().nullable().optional(),
  created_at: z.string(),
});
export type GrainUser = z.infer<typeof UserSchema>;

export const UserPrivateSettingsSchema = z.object({
  user_id: z.string().uuid(),
  blocked_domains: z.array(z.string()),
  blocked_ios_tokens: z.string().nullable(),
  blocked_android_packages: z.array(z.string()),
  unlocked_swap_credits: z.number().int().min(0).default(0),
  updated_at: z.string(),
});
export type UserPrivateSettings = z.infer<typeof UserPrivateSettingsSchema>;

export const UserNoteSchema = z.object({
  id: z.string().uuid(),
  recipient_id: z.string().uuid(),
  sender_id: z.string().uuid().nullable(),
  sender_name: z.string().nullable().optional(),
  is_anonymous: z.boolean(),
  body: z.string().min(1).max(GRAIN_BOUNDS.MAX_NOTE_CHARS),
  created_at: z.string(),
});
export type UserNote = z.infer<typeof UserNoteSchema>;

export const GroupSchema = z.object({
  id: z.string().uuid(),
  invite_code: z.string().min(4),
  timezone: z.string().min(1),
  group_cap_percent: z
    .number()
    .int()
    .min(GRAIN_BOUNDS.MIN_GROUP_CAP_PERCENT)
    .max(GRAIN_BOUNDS.MAX_GROUP_CAP_PERCENT),
  weekly_ratchet_percent: z
    .number()
    .int()
    .min(GRAIN_BOUNDS.MIN_RATCHET_PERCENT)
    .max(GRAIN_BOUNDS.MAX_RATCHET_PERCENT),
  group_focus_hours: z.array(FocusHourWindowSchema).default([]),
  group_weekly_cap_seconds: z.number().int().min(0),
  group_remaining_seconds: z.number().int().min(0),
  week_start_date: z.string(),
  group_streak: z.number().int().min(0),
  solo_since_at: z.string().nullable().optional(),
  created_at: z.string(),
});
export type GrainGroup = z.infer<typeof GroupSchema>;

export const GroupMemberSchema = z.object({
  user_id: z.string().uuid(),
  group_id: z.string().uuid(),
  orb_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  joined_at: z.string(),
});
export type GroupMember = z.infer<typeof GroupMemberSchema>;

export const PresetExcuseEnum = z.enum([
  PRESET_EXCUSES[0].id,
  PRESET_EXCUSES[1].id,
  PRESET_EXCUSES[2].id,
  PRESET_EXCUSES[3].id,
  PRESET_EXCUSES[4].id,
]);

export const ExcuseTypeSchema = z.union([PresetExcuseEnum, z.literal('focus_custom')]);

export const PassStatusSchema = z.enum(['active', 'completed', 'stopped_early']);
export type PassStatus = z.infer<typeof PassStatusSchema>;

export const PassSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  group_id: z.string().uuid().nullable(),
  excuse_type: ExcuseTypeSchema,
  excuse_text: z.string().max(GRAIN_BOUNDS.MAX_EXCUSE_CHARS).nullable(),
  planned_seconds: z
    .number()
    .int()
    .min(GRAIN_BOUNDS.MIN_PASS_SECONDS)
    .max(GRAIN_BOUNDS.MAX_PASS_SECONDS),
  actual_seconds: z.number().int().min(0).nullable(),
  status: PassStatusSchema,
  started_at: z.string(),
  expires_at: z.string(),
  ended_at: z.string().nullable(),
});
export type GrainPass = z.infer<typeof PassSchema>;

export const SessionOrbSchema = z.object({
  id: z.string().uuid(),
  pass_id: z.string().uuid(),
  user_id: z.string().uuid(),
  group_id: z.string().uuid().nullable(),
  orb_color: z.string(),
  duration_seconds: z.number().int().min(1),
  created_at: z.string(),
});
export type SessionOrb = z.infer<typeof SessionOrbSchema>;

export const ChatEventTypeSchema = z.enum([
  'message',
  'unlock_log',
  'vote_card',
  'system_notice',
]);
export type ChatEventType = z.infer<typeof ChatEventTypeSchema>;

export const ChatEventSchema = z.object({
  id: z.string().uuid(),
  group_id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  event_type: ChatEventTypeSchema,
  payload: z.record(z.unknown()),
  created_at: z.string(),
});
export type ChatEvent = z.infer<typeof ChatEventSchema>;

export const VoteActionTypeSchema = z.enum([
  'focus_unlock',
  'app_swap',
  'raise_personal_cap',
  'group_loosen',
  'leave_group',
]);
export type VoteActionType = z.infer<typeof VoteActionTypeSchema>;

export const VoteStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'auto_completed',
]);
export type VoteStatus = z.infer<typeof VoteStatusSchema>;

export const VoteDecisionSchema = z.enum(['approve', 'reject']);
export type VoteDecision = z.infer<typeof VoteDecisionSchema>;

export const VoteRequestSchema = z.object({
  id: z.string().uuid(),
  group_id: z.string().uuid(),
  requester_id: z.string().uuid(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  action_type: VoteActionTypeSchema,
  payload: z.record(z.unknown()),
  status: VoteStatusSchema,
  required_approvals: z.number().int().min(1),
  expires_at: z.string().nullable(),
  created_at: z.string(),
});
export type VoteRequest = z.infer<typeof VoteRequestSchema>;

export const VoteResponseSchema = z.object({
  request_id: z.string().uuid(),
  voter_id: z.string().uuid(),
  decision: VoteDecisionSchema,
  created_at: z.string(),
});
export type VoteResponse = z.infer<typeof VoteResponseSchema>;

export const DeviceTokenSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  platform: z.enum(['ios', 'android']),
  token: z.string().min(1),
  updated_at: z.string(),
});
export type DeviceToken = z.infer<typeof DeviceTokenSchema>;

export interface BlockScreenItem {
  source: 'preset' | 'custom_note';
  sticker: 'ROAST' | 'SUPPORTIVE' | 'NOTE';
  mediaKey: (typeof MEME_MANIFEST)[number]['key'];
  message: string;
  attribution: string;
}

export type StatsTimeframe = 'today' | 'week' | 'month' | 'all';

export interface RankedMemberStat {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  orbColor: string;
  totalSeconds: number;
  sessionCount: number;
  rank: number;
  isLeastUsed: boolean;
}
