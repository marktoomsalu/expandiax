import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * A signed-out phone unlinking itself from the account it was signed in to,
 * so it stops getting that account's notifications. Only the phone itself
 * knows its push token, so the token is the proof; nothing else is touched.
 */
export async function POST(request: NextRequest) {
  const { token } = ((await request.json().catch(() => ({}))) ?? {}) as { token?: unknown };
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) return NextResponse.json({ ok: false }, { status: 400 });
  await createAdminClient().from("device_tokens").delete().eq("token", token);
  return NextResponse.json({ ok: true });
}
