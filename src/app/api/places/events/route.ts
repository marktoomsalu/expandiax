import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { searchListedEvents } from "@/lib/concerts";

export const dynamic = "force-dynamic";

// Events on sale matching what's typed, to plan one.
export async function GET(request: NextRequest) {
  if (!(await getAuthUser()) || !(await plansOn())) return NextResponse.json({ events: [] }, { status: 401 });
  const events = await searchListedEvents(request.nextUrl.searchParams.get("q") ?? "").catch(() => []);
  return NextResponse.json({ events: events.map((e) => ({ key: e.id, name: e.name, date: e.date, time: e.time, venue: e.venue, city: e.city, countryCode: e.countryCode, category: e.category, url: e.url, image: e.image })) });
}
