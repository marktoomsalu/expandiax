import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Signing in on a phone that was signed out: its token is still there with
 * no account (migration 091), out of reach of the app's own save (RLS), so
 * the server links it to whoever just signed in.
 */
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { token, platform, timezone } = ((await request.json().catch(() => ({}))) ?? {}) as { token?: unknown; platform?: unknown; timezone?: unknown };
  if (typeof token !== "string" || token.length < 20 || token.length > 4096 || (platform !== "ios" && platform !== "android")) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const row = { user_id: user.id, token, platform, ...(typeof timezone === "string" && timezone.length < 64 ? { timezone } : {}) };
  const admin = createAdminClient();
  const { error } = await admin.from("device_tokens").upsert(row, { onConflict: "token" });
  if (error) await admin.from("device_tokens").upsert({ user_id: user.id, token, platform }, { onConflict: "token" });
  return NextResponse.json({ ok: true });
}
