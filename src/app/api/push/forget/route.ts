import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const valid = (t: unknown): t is string => typeof t === "string" && t.length >= 20 && t.length <= 4096;

/**
 * A phone signing out, or found signed out: it's unlinked from the account
 * (no more likes, chats or "were you there too?"), but keeps its token, so
 * general announcements for everyone (a new version) still reach it
 * (migration 091). Only the phone itself knows its push token, so the
 * token is the proof; nothing else is touched.
 */
export async function POST(request: NextRequest) {
  const { token } = ((await request.json().catch(() => ({}))) ?? {}) as { token?: unknown };
  if (!valid(token)) return NextResponse.json({ ok: false }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from("device_tokens").update({ user_id: null }).eq("token", token);
  // Before migration 091 a phone can't be without an account: take it off altogether.
  if (error) await admin.from("device_tokens").delete().eq("token", token);
  return NextResponse.json({ ok: true });
}
