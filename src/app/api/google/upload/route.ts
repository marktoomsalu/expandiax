import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { plansOn } from "@/lib/plans/release";
import { importUpload } from "@/lib/plans/importPlaces";

export const maxDuration = 60;

// A Google Takeout file (the .zip, or a list's .csv / Saved Places.json):
// only the places in it are kept, for adding to trips.
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (file.size > 40 * 1024 * 1024) return NextResponse.json({ error: "too_big" }, { status: 413 });
  try {
    const { places } = await importUpload(createAdminClient(), user.id, file.name, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ places });
  } catch (e) {
    const code = e instanceof Error ? e.message : "failed";
    return NextResponse.json({ error: ["too_big", "unknown_file", "not_a_zip", "bad_zip"].includes(code) ? code : "failed" }, { status: 422 });
  }
}
