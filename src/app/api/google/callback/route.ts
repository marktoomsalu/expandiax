import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NATIVE_APP_SCHEME } from "@/lib/capacitor";
import { exchangeCode, readState, sealToken, startArchive } from "@/lib/plans/google";

export const dynamic = "force-dynamic";

// Google sends the person back here after its consent screen. With their
// yes, the one-time copy is started (it takes Google a few minutes) and
// they go back to their trip, which shows it coming in.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const state = readState(q.get("state"));
  const back = (result: string) => {
    const path = `${state?.plan ? `/plans/${state.plan}` : "/plans"}?google=${result}`;
    return NextResponse.redirect(state?.app ? `${NATIVE_APP_SCHEME}://open?path=${encodeURIComponent(path)}` : new URL(path, request.nextUrl.origin));
  };
  if (!state) return NextResponse.redirect(new URL("/plans?google=expired", request.nextUrl.origin));
  const code = q.get("code");
  if (!code) {
    if (q.get("error") !== "access_denied") console.error("google callback: no code", q.get("error"));
    return back(q.get("error") === "access_denied" ? "declined" : "failed");
  }
  try {
    const tokens = await exchangeCode(request.nextUrl.origin, code);
    if (!tokens.refresh_token) {
      console.error("google callback: no refresh token");
      return back("failed");
    }
    const job = await startArchive(tokens.access_token, tokens.scope);
    const admin = createAdminClient();
    const { error } = await admin.from("google_imports").insert({ user_id: state.u, source: "portability", status: "pending", job_id: job, token_enc: sealToken(tokens.refresh_token) });
    if (error) console.error("google callback: saving the import", error.message);
    return back(error ? "failed" : "started");
  } catch (e) {
    console.error("google callback", e instanceof Error ? e.message : e);
    return back("failed");
  }
}
