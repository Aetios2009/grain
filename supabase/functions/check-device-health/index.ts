import {
  apnsStubProvider,
  corsHeaders,
  createServiceClient,
  jsonResponse,
  parseServiceAccount,
  sendFcmMessage,
  timingSafeEqual,
  type PushDeliveryResult,
} from "../_shared/push.ts";

interface TokenRow {
  id: string;
  user_id: string;
  platform: "ios" | "android";
  token: string;
  updated_at: string;
}

interface CheckedToken {
  row: TokenRow;
  result: PushDeliveryResult;
}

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
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!serviceRoleKey || !bearer || !timingSafeEqual(bearer, serviceRoleKey)) {
      return jsonResponse({ error: "Service role authorization required." }, 401);
    }

    const checkStartedAtIso = new Date().toISOString();
    const supabase = createServiceClient();
    const sa = parseServiceAccount();

    if (!sa) {
      return jsonResponse({
        skipped: true,
        reason: "FCM_SERVICE_ACCOUNT_JSON is not configured.",
        checked_users: 0,
        removed_users: 0,
      });
    }

    // Only check users who currently belong to an accountability group
    const { data: members, error: membersErr } = await supabase
      .from("group_members")
      .select("user_id, group_id");

    if (membersErr) throw membersErr;
    if (!members || members.length === 0) {
      return jsonResponse({ checked_users: 0, checked_tokens: 0, removed_users: 0 });
    }

    const memberUserIds = members.map((m) => m.user_id as string);

    const [{ data: tokens, error: tokensErr }, { data: users, error: usersErr }] = await Promise.all([
      supabase
        .from("device_tokens")
        .select("id, user_id, platform, token, updated_at")
        .in("user_id", memberUserIds),
      supabase
        .from("users")
        .select("id, display_name")
        .in("id", memberUserIds),
    ]);

    if (tokensErr) throw tokensErr;
    if (usersErr) throw usersErr;

    const displayNameByUser = new Map<string, string>();
    for (const u of users ?? []) {
      displayNameByUser.set(u.id as string, (u.display_name as string) || "A member");
    }

    const tokensByUser = new Map<string, TokenRow[]>();
    for (const t of (tokens ?? []) as TokenRow[]) {
      const list = tokensByUser.get(t.user_id) ?? [];
      list.push(t);
      tokensByUser.set(t.user_id, list);
    }

    let checkedTokens = 0;
    let removedUsers = 0;
    let purgedStaleTokens = 0;

    for (const [userId, userTokens] of tokensByUser.entries()) {
      const results: CheckedToken[] = await Promise.all(
        userTokens.map(async (row) => {
          checkedTokens += 1;
          const result =
            row.platform === "android"
              ? await sendFcmMessage(sa, {
                  token: row.token,
                  silent: true,
                  data: {
                    type: "health_check",
                    ts: checkStartedAtIso,
                  },
                })
              : await apnsStubProvider.send({
                  token: row.token,
                  contentAvailable: true,
                  data: {
                    type: "health_check",
                    ts: checkStartedAtIso,
                  },
                });
          return { row, result };
        }),
      );

      const evaluated = results.filter((r) => !r.result.skipped);
      if (evaluated.length === 0) {
        continue;
      }

      const unregisteredRows = evaluated.filter((r) => r.result.unregistered).map((r) => r.row);
      const validOrNonUnregistered = evaluated.filter((r) => !r.result.unregistered);

      if (unregisteredRows.length === 0) {
        continue;
      }

      // Delete tokens confirmed UNREGISTERED by FCM/APNs
      const unregisteredIds = unregisteredRows.map((r) => r.id);
      await supabase.from("device_tokens").delete().in("id", unregisteredIds);
      purgedStaleTokens += unregisteredIds.length;

      // If another mobile token for this user is still valid (or was refreshed after check start),
      // do not treat this as an uninstall.
      if (validOrNonUnregistered.length > 0) {
        continue;
      }

      const { data: remainingFreshTokens, error: refreshErr } = await supabase
        .from("device_tokens")
        .select("id")
        .eq("user_id", userId);

      if (refreshErr) throw refreshErr;
      if (remainingFreshTokens && remainingFreshTokens.length > 0) {
        continue;
      }

      // Objective uninstall confirmed: remove user from group_members (preserving all user data),
      // rotate invite code, post system_notice, and push remaining group members.
      const { data: uninstallRes, error: uninstallErr } = await supabase.rpc("handle_uninstall", {
        p_user_id: userId,
      });

      if (uninstallErr) throw uninstallErr;

      const resObj = uninstallRes as { removed?: boolean; group_id?: string | null } | null;
      if (resObj?.removed && resObj.group_id) {
        removedUsers += 1;
        const displayName = displayNameByUser.get(userId) ?? "A member";
        const noticeBody = `${displayName} was removed (app uninstalled). Invite code rotated.`;

        const { data: remainingMembers } = await supabase
          .from("group_members")
          .select("user_id")
          .eq("group_id", resObj.group_id);

        const recipientIds = (remainingMembers ?? []).map((m) => m.user_id as string);
        if (recipientIds.length > 0) {
          const { data: recipientTokens } = await supabase
            .from("device_tokens")
            .select("platform, token")
            .in("user_id", recipientIds);

          await Promise.all(
            (recipientTokens ?? []).map((rt) =>
              rt.platform === "android"
                ? sendFcmMessage(sa, {
                    token: rt.token as string,
                    title: "Grain Accountability",
                    body: noticeBody,
                    data: {
                      event_type: "system_notice",
                      group_id: resObj.group_id as string,
                      user_id: userId,
                    },
                    silent: false,
                  })
                : apnsStubProvider.send({
                    token: rt.token as string,
                    title: "Grain Accountability",
                    body: noticeBody,
                    data: {
                      event_type: "system_notice",
                      group_id: resObj.group_id as string,
                      user_id: userId,
                    },
                    contentAvailable: false,
                  }),
            ),
          );
        }
      }
    }

    return jsonResponse({
      checked_users: tokensByUser.size,
      checked_tokens: checkedTokens,
      purged_stale_tokens: purgedStaleTokens,
      removed_users: removedUsers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: message }, 500);
  }
});
