import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
  type SupportedStorage,
} from '@supabase/supabase-js';

export type GrainSupabaseClient = SupabaseClient;

export function createGrainSupabaseClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
  storage?: SupportedStorage
): GrainSupabaseClient {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

export function isSupabaseConfigured(url?: string | null, anonKey?: string | null): boolean {
  if (!url || !anonKey) return false;
  if (url.includes('your-project-ref') || anonKey.includes('your-supabase-anon-key')) {
    return false;
  }
  return url.startsWith('https://') || url.startsWith('http://');
}

export interface GroupRealtimeHandlers {
  onGroupChange?: () => void;
  onMembersChange?: () => void;
  onChatChange?: () => void;
  onVotesChange?: () => void;
  onOrbsChange?: () => void;
}

export function subscribeToGroupRealtime(
  client: GrainSupabaseClient,
  groupId: string,
  handlers: GroupRealtimeHandlers
): () => void {
  const channel: RealtimeChannel = client
    .channel(`grain:group:${groupId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${groupId}` },
      () => handlers.onGroupChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${groupId}` },
      () => handlers.onMembersChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'chat_events', filter: `group_id=eq.${groupId}` },
      () => handlers.onChatChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'vote_requests', filter: `group_id=eq.${groupId}` },
      () => handlers.onVotesChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'session_orbs', filter: `group_id=eq.${groupId}` },
      () => handlers.onOrbsChange?.()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export interface UserRealtimeHandlers {
  onUserChange?: () => void;
  onPrivateSettingsChange?: () => void;
  onPassesChange?: () => void;
}

export function subscribeToUserRealtime(
  client: GrainSupabaseClient,
  userId: string,
  handlers: UserRealtimeHandlers
): () => void {
  const channel: RealtimeChannel = client
    .channel(`grain:user:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'users', filter: `id=eq.${userId}` },
      () => handlers.onUserChange?.()
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'user_private_settings',
        filter: `user_id=eq.${userId}`,
      },
      () => handlers.onPrivateSettingsChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'passes', filter: `user_id=eq.${userId}` },
      () => handlers.onPassesChange?.()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
