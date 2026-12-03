import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export interface FcmServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushDeliveryResult {
  ok: boolean;
  unregistered: boolean;
  skipped?: boolean;
  status: number;
  error?: string;
}

export interface FcmSendOptions {
  token: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
  silent?: boolean;
}

export interface ApnsSendOptions {
  token: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
  contentAvailable?: boolean;
}

export interface ApnsProvider {
  send(options: ApnsSendOptions): Promise<PushDeliveryResult>;
}

const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedAccessToken: { token: string; expiresAtMs: number; projectId: string } | null = null;

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.");
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export function parseServiceAccount(): FcmServiceAccount | null {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if (!raw || !raw.trim()) return null;
  const parsed = JSON.parse(raw) as Partial<FcmServiceAccount>;
  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw new Error("FCM_SERVICE_ACCOUNT_JSON is missing project_id, client_email, or private_key.");
  }
  return {
    project_id: parsed.project_id,
    client_email: parsed.client_email,
    private_key: parsed.private_key,
  };
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToPkcs8Der(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getFcmAccessToken(sa: FcmServiceAccount): Promise<string> {
  const nowMs = Date.now();
  if (
    cachedAccessToken &&
    cachedAccessToken.projectId === sa.project_id &&
    cachedAccessToken.expiresAtMs - 60_000 > nowMs
  ) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: FCM_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );

  const signingInput = `${header}.${claimSet}`;
  const keyData = pemToPkcs8Der(sa.private_key);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(signatureBuffer))}`;

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth2 token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token: string; expires_in?: number };
  cachedAccessToken = {
    token: tokenJson.access_token,
    expiresAtMs: nowMs + (tokenJson.expires_in ?? 3600) * 1000,
    projectId: sa.project_id,
  };
  return tokenJson.access_token;
}

function isFcmUnregisteredResponse(status: number, body: unknown): boolean {
  if (!body || typeof body !== "object") {
    return status === 404 || status === 410;
  }
  const errObj = (body as { error?: Record<string, unknown> }).error;
  if (!errObj) return false;

  const details = Array.isArray(errObj.details) ? errObj.details : [];
  for (const detail of details) {
    if (
      detail &&
      typeof detail === "object" &&
      (detail as { errorCode?: string }).errorCode === "UNREGISTERED"
    ) {
      return true;
    }
  }

  const errStatus = typeof errObj.status === "string" ? errObj.status : "";
  const errMsg = typeof errObj.message === "string" ? errObj.message : "";
  return (
    errStatus === "NOT_FOUND" ||
    errStatus === "UNREGISTERED" ||
    errMsg.includes("Requested entity was not found") ||
    errMsg.includes("UNREGISTERED")
  );
}

export async function sendFcmMessage(
  sa: FcmServiceAccount | null,
  options: FcmSendOptions,
): Promise<PushDeliveryResult> {
  if (!sa) {
    return {
      ok: false,
      unregistered: false,
      skipped: true,
      status: 0,
      error: "FCM_SERVICE_ACCOUNT_JSON is not configured.",
    };
  }

  const accessToken = await getFcmAccessToken(sa);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

  const message: Record<string, unknown> = {
    token: options.token,
    data: options.data ?? {},
    android: {
      priority: options.silent ? "normal" : "high",
    },
  };

  if (!options.silent && (options.title || options.body)) {
    message.notification = {
      title: options.title ?? "Grain",
      body: options.body ?? "",
    };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message }),
  });

  if (res.ok) {
    return { ok: true, unregistered: false, status: res.status };
  }

  let parsedBody: unknown = null;
  const rawBody = await res.text();
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    parsedBody = null;
  }

  return {
    ok: false,
    unregistered: isFcmUnregisteredResponse(res.status, parsedBody),
    status: res.status,
    error: rawBody,
  };
}

/**
 * Post-MVP APNs HTTP/2 provider stub.
 * Preserves the iOS delivery & BadDeviceToken/Unregistered contract so iOS
 * can be enabled without reworking send-push or check-device-health.
 */
export const apnsStubProvider: ApnsProvider = {
  send(_options: ApnsSendOptions): Promise<PushDeliveryResult> {
    const keyP8 = Deno.env.get("APNS_KEY_P8");
    const keyId = Deno.env.get("APNS_KEY_ID");
    const teamId = Deno.env.get("APNS_TEAM_ID");
    const bundleId = Deno.env.get("APNS_BUNDLE_ID");

    if (!keyP8 || !keyId || !teamId || !bundleId) {
      return Promise.resolve({
        ok: false,
        unregistered: false,
        skipped: true,
        status: 0,
        error: "APNs credentials not configured (post-MVP iOS target).",
      });
    }

    return Promise.resolve({
      ok: false,
      unregistered: false,
      skipped: true,
      status: 501,
      error: "APNs HTTP/2 transport not enabled in MVP build.",
    });
  },
};

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}
