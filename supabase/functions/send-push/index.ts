import {
  apnsStubProvider,
  corsHeaders,
  createServiceClient,
  jsonResponse,
  parseServiceAccount,
  sendFcmMessage,
  timingSafeEqual,
} from "../_shared/push.ts";

interface SendPushRequest {
  group_id?: string;
  user_ids?: string[];
  exclude_user_id?: string;
  event_type: "focus_unlock" | "vote_card" | "system_notice" | "message";
  title: string;
  body: string;
  data?: Record<string, string>;
}

const ALLOWED_EVENTS = new Set(["focus_unlock", "vote_card", "system_notice", "message"]);

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearer) {
      return jsonResponse({ error: "Missing Authorization header." }, 401);
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const isServiceCaller = serviceRoleKey.length > 0 && timingSafeEqual(bearer, serviceRoleKey);
    const supabase = createServiceClient();

    let callerUserId: string | null = null;
    if (!isServiceCaller) {
      const { data: userData, error: userErr } = await supabase.auth.getUser(bearer);
      if (userErr || !userData.user) {
        return jsonResponse({ error: "Invalid or expired JWT." }, 401);
      }
      callerUserId = userData.user.id;
    }

    const payload = (await req.json()) as Partial<SendPushRequest>;
    if (!payload.event_type || !ALLOWED_EVENTS.has(payload.event_type)) {
      return jsonResponse({ error: "Invalid event_type." }, 400);
    }
    if (!payload.title || !payload.body) {
      return jsonResponse({ error: "title and body are required." }, 400);
    }

    let targetUserIds: string[] = [];

    if (payload.group_id) {
      if (callerUserId) {
        const { data: membership, error: memberErr } = await supabase
          .from("group_members")
          .select("user_id")
          .eq("group_id", payload.group_id)
          .eq("user_id", callerUserId)
          .maybeSingle();

        if (memberErr || !membership) {
          return jsonResponse({ error: "Caller is not a member of this group." }, 403);
        }
      }

      const { data: members, error: membersErr } = await supabase
        .from("group_members")
        .select("user_id")
        .eq("group_id", payload.group_id);

      if (membersErr) {
        throw membersErr;
      }

      targetUserIds = (members ?? []).map((m) => m.user_id as string);
    } else if (Array.isArray(payload.user_ids) && payload.user_ids.length > 0) {
      if (callerUserId && payload.user_ids.some((id) => id !== callerUserId)) {
        return jsonResponse({ error: "User callers must target a group_id." }, 403);
      }
      targetUserIds = payload.user_ids;
    } else {
      return jsonResponse({ error: "group_id or user_ids is required." }, 400);
    }

    const excludeId = payload.exclude_user_id ?? callerUserId;
    if (excludeId) {
      targetUserIds = targetUserIds.filter((id) => id !== excludeId);
    }

    if (targetUserIds.length === 0) {
      return jsonResponse({ sent: 0, failed: 0, skipped: 0, unregistered_tokens: 0 });
    }

    const { data: tokens, error: tokensErr } = await supabase
      .from("device_tokens")
      .select("id, user_id, platform, token")
      .in("user_id", targetUserIds);

    if (tokensErr) {
      throw tokensErr;
    }

    const sa = parseServiceAccount();
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    let unregisteredTokens = 0;

    const dataPayload: Record<string, string> = {
      ...(payload.data ?? {}),
      event_type: payload.event_type,
      ...(payload.group_id ? { group_id: payload.group_id } : {}),
    };

    await Promise.all(
      (tokens ?? []).map(async (row) => {
        const platform = row.platform as "ios" | "android";
        const result =
          platform === "android"
            ? await sendFcmMessage(sa, {
                token: row.token as string,
                title: payload.title,
                body: payload.body,
                data: dataPayload,
                silent: false,
              })
            : await apnsStubProvider.send({
                token: row.token as string,
                title: payload.title,
                body: payload.body,
                data: dataPayload,
                contentAvailable: false,
              });

        if (result.ok) {
          sent += 1;
        } else if (result.skipped) {
          skipped += 1;
        } else {
          failed += 1;
          if (result.unregistered) {
            unregisteredTokens += 1;
          }
        }
      }),
    );

    return jsonResponse({
      sent,
      failed,
      skipped,
      unregistered_tokens: unregisteredTokens,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: message }, 500);
  }
});
