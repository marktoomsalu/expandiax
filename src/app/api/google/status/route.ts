import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { plansOn } from "@/lib/plans/release";
import { checkPortability } from "@/lib/plans/importPlaces";
import { portabilityConfigured } from "@/lib/plans/google";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Where someone's Google Maps places are: none yet, on their way from
// Google (checked now), or in. Also whether connecting to Google is on.
export async function GET() {
  const user = await getAuthUser();
  if (!user || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const [{ data: latest }, { count }] = await Promise.all([
    admin.from("google_imports").select("id, user_id, status, job_id, token_enc, created_at, error").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("google_saved_places").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  let status = latest?.status ?? null;
  if (latest?.status === "pending") status = await checkPortability(admin, latest).catch(() => "pending");
  return NextResponse.json({ status, places: count ?? 0, connectable: portabilityConfigured() });
}

// Forget every Google place kept (they can bring them in again any time).
export async function DELETE() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  await admin.from("google_saved_places").delete().eq("user_id", user.id);
  await admin.from("google_imports").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
