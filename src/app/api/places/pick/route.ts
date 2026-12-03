import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { pickPlace, placesConfigured } from "@/lib/plans/googlePlaces";

export const dynamic = "force-dynamic";

// The Google Maps place someone picked from the suggestions: where it is.
export async function GET(request: NextRequest) {
  if (!(await getAuthUser()) || !(await plansOn())) return NextResponse.json({ place: null }, { status: 401 });
  if (!placesConfigured()) return NextResponse.json({ place: null }, { status: 503 });
  const sp = request.nextUrl.searchParams;
  const session = /^[0-9a-f-]{36}$/i.test(sp.get("session") ?? "") ? sp.get("session")! : crypto.randomUUID();
  try {
    const place = await pickPlace(sp.get("id") ?? "", session, (sp.get("name") ?? "").slice(0, 200));
    return NextResponse.json({ place });
  } catch (e) {
    console.error("places pick", e instanceof Error ? e.message : e);
    return NextResponse.json({ place: null }, { status: 502 });
  }
}
