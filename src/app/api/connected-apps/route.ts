import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Disconnect an AI app (ChatGPT, Claude): its tokens stop working at once. */
export async function DELETE(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { clientId?: string } | null;
  if (!body?.clientId) return NextResponse.json({ error: "Which app?" }, { status: 400 });
  await createAdminClient().from("oauth_tokens").delete().eq("user_id", user.id).eq("client_id", body.clientId);
  return NextResponse.json({ ok: true });
}
