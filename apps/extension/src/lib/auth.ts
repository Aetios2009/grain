import {
  createGrainSupabaseClient,
  isSupabaseConfigured,
  type GrainSupabaseClient,
} from '@grain/shared';
import { chromeSupabaseStorageAdapter } from './storage';

const SUPABASE_URL = import.meta.env.WXT_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.WXT_SUPABASE_ANON_KEY as string | undefined;

let cachedClient: GrainSupabaseClient | null = null;

export function isCloudConfigured(): boolean {
  return isSupabaseConfigured(SUPABASE_URL, SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): GrainSupabaseClient | null {
  if (!isCloudConfigured() || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createGrainSupabaseClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      chromeSupabaseStorageAdapter
    );
  }
  return cachedClient;
}

export async function signInWithGooglePkce(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: true };
  }

  if (typeof chrome === 'undefined' || !chrome.identity?.launchWebAuthFlow) {
    return {
      ok: false,
      error: 'Chrome identity API unavailable in this environment.',
    };
  }

  try {
    const redirectTo = chrome.identity.getRedirectURL();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      return { ok: false, error: error?.message ?? 'Failed to start Google sign-in.' };
    }

    const callbackUrl = await chrome.identity.launchWebAuthFlow({
      url: data.url,
      interactive: true,
    });

    if (!callbackUrl) {
      return { ok: false, error: 'Google sign-in was cancelled.' };
    }

    const parsed = new URL(callbackUrl);
    const code = parsed.searchParams.get('code');
    if (code) {
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        return { ok: false, error: exchangeError.message };
      }
      return { ok: true };
    }

    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error: sessionError } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionError) {
        return { ok: false, error: sessionError.message };
      }
      return { ok: true };
    }

    return { ok: false, error: 'OAuth callback did not include a session code.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google sign-in failed.',
    };
  }
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}
