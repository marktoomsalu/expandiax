import { NextRequest, NextResponse } from "next/server";
import { adminId } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { INFO_FIELDS, type GoodToKnow } from "@/lib/plans/upcoming";

// Good to know, written by the organiser (for now: ExpandiaX admins, on a
// partner's behalf). Empty fields are left out.
export async function POST(request: NextRequest, { params }: { params: { key: string } }) {
  if (!(await adminId())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const info: GoodToKnow = {};
  for (const { key } of INFO_FIELDS) {
    const v = typeof body[key] === "string" ? (body[key] as string).replace(/\s+/g, " ").trim().slice(0, 600) : "";
    if (v) info[key] = v;
  }
  const { error } = await createAdminClient()
    .from("upcoming_events")
    .update({ info, info_from: Object.keys(info).length ? "organiser" : "", info_updated_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("event_key", decodeURIComponent(params.key));
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}
