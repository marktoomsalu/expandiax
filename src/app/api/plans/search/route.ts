import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { searchPlacesIn } from "@/lib/plans/placeSearch";

// Places for a trip's list: what's typed, in the trip's country.
export async function GET(request: NextRequest) {
  if (!(await getAuthUser()) || !(await plansOn())) return NextResponse.json({ places: [] }, { status: 401 });
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const country = (request.nextUrl.searchParams.get("country") ?? "").toUpperCase();
  return NextResponse.json({ places: await searchPlacesIn(q, country) });
}
