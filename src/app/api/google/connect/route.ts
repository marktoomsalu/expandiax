import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { consentUrl, portabilityConfigured, signState } from "@/lib/plans/google";

// The link to Google's consent screen for this person (signed, so the
// answer comes back to the right account even from the app's browser sheet).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!portabilityConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { plan?: string; app?: boolean };
  const plan = typeof body.plan === "string" && /^[0-9a-f-]{36}$/.test(body.plan) ? body.plan : null;
  return NextResponse.json({ url: consentUrl(request.nextUrl.origin, signState({ u: user.id, plan, app: !!body.app })) });
}
