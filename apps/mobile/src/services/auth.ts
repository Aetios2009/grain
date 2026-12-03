import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import {
  createGrainSupabaseClient,
  isSupabaseConfigured,
  type GrainSupabaseClient,
} from '@grain/shared';

interface ExtraConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  googleWebClientId?: string;
  googleAndroidClientId?: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as ExtraConfig;

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl ?? '';
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? extra.supabaseAnonKey ?? '';
const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? extra.googleWebClientId ?? '';

export const hasLiveSupabaseEnv = isSupabaseConfigured(SUPABASE_URL, SUPABASE_ANON_KEY);

let cachedClient: GrainSupabaseClient | null = null;

export function getSupabaseClient(): GrainSupabaseClient | null {
  if (!hasLiveSupabaseEnv) return null;
  if (!cachedClient) {
    cachedClient = createGrainSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, AsyncStorage);
  }
  return cachedClient;
}

export interface GoogleAuthResult {
  mode: 'live' | 'demo';
  userId: string;
  avatarUrl: string | null;
}

let googleConfigured = false;

export async function configureGoogleSignIn(): Promise<void> {
  if (googleConfigured || !GOOGLE_WEB_CLIENT_ID) return;
  try {
    const mod = await import('@react-native-google-signin/google-signin');
    mod.GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
    googleConfigured = true;
  } catch {
    // Native Google Sign-In unavailable in web/test/unlinked environment
  }
}

/**
 * Authenticates via native Google Sign-In -> Supabase signInWithIdToken.
 * Imports ONLY the Google profile photo (`avatar_url`); display_name is never
 * auto-imported and is always chosen by the user in onboarding.
 *
 * When Supabase `.env` values are still placeholders, returns a clean Demo
 * auth result so the mobile UI can be previewed immediately.
 */
export async function signInWithGoogle(): Promise<GoogleAuthResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      mode: 'demo',
      userId: '00000000-0000-4000-8000-000000000001',
      avatarUrl: null,
    };
  }

  await configureGoogleSignIn();
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const signInResponse = await GoogleSignin.signIn();
  const idToken = signInResponse.data?.idToken ?? null;
  const avatarUrl = signInResponse.data?.user?.photo ?? null;

  if (!idToken) {
    throw new Error('Google Sign-In did not return an ID token.');
  }

  const { data, error } = await client.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });

  if (error || !data.user) {
    throw new Error(error?.message ?? 'Supabase Google authentication failed.');
  }

  if (avatarUrl) {
    await client
      .from('users')
      .update({ avatar_url: avatarUrl })
      .eq('id', data.user.id);
  }

  return {
    mode: 'live',
    userId: data.user.id,
    avatarUrl,
  };
}

export async function signOutGrain(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut();
  }
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch {
    // Ignore when native module is unlinked
  }
}
