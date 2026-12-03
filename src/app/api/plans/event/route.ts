import { NextRequest, NextResponse } from "next/server";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { plansOn } from "@/lib/plans/release";
import { ensureUpcoming, snapshotFrom } from "@/lib/plans/upcoming";
import { findPlace, placesConfigured } from "@/lib/plans/googlePlaces";
import type { PickedPlaceLite, PlanEvent } from "@/lib/plans/core";

export const dynamic = "force-dynamic";

const CATEGORIES = ["music", "festival", "sport", "conference", "arts", "other"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown, lim: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim ? v : null);

type Body = {
  listing?: { key?: string; name?: string; date?: string; time?: string | null; venue?: string; city?: string; countryCode?: string | null; category?: string; url?: string | null; image?: string | null };
  custom?: { title?: string; date?: string; time?: string | null; category?: string; venue?: PickedPlaceLite | null };
};

/**
 * Plan an event: one on sale (its page, going, talk; you're marked as
 * going) or your own (a wedding, a local race: private, only on your
 * plan). The venue is found on Google Maps for directions and places
 * nearby. Gives the plan's id (the same plan again for the same event).
 */
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Body;
  const supabase = createClient();

  if (body.listing) {
    const l = body.listing;
    const key = text(l.key, 200);
    if (!key) return NextResponse.json({ error: "bad_event" }, { status: 400 });
    const { data: had } = await supabase.from("trip_plans").select("id").eq("user_id", user.id).eq("event_key", key).maybeSingle();
    if (had) return NextResponse.json({ id: had.id });

    const snap = snapshotFrom(key, { n: l.name, d: l.date, t: l.time ?? undefined, v: l.venue, c: l.city, cc: l.countryCode ?? undefined, cat: l.category, u: l.url ?? undefined, i: l.image ?? undefined });
    const e = await ensureUpcoming(createAdminClient(), key, snap);
    if (!e) return NextResponse.json({ error: "bad_event" }, { status: 400 });
    const venue = placesConfigured() && (e.venue || e.city) ? await findPlace([e.venue, e.city].filter(Boolean).join(", ")).catch(() => null) : null;
    const details: PlanEvent = { time: e.start_time, venue: e.venue, city: e.city, place_id: venue?.placeId ?? null, lat: venue?.lat ?? null, lng: venue?.lng ?? null, category: e.category, url: e.url, image: e.image };
    const country = e.country_code ?? venue?.countryCode ?? null;
    const { data, error } = await supabase
      .from("trip_plans")
      .insert({ kind: "event", title: e.name, event_key: key, event: details, country_code: country, countries: country ? [country] : [], start_date: e.event_date, end_date: e.event_date })
      .select("id")
      .single();
    if (error || !data) return NextResponse.json({ error: "not_saved" }, { status: 500 });
    // Planning it means going: friends see it, and "it was yesterday" follows.
    await supabase.from("event_interest").upsert(
      { event_key: key, name: e.name, event_date: e.event_date, venue: e.venue, city: e.city, country_code: e.country_code, category: e.category, url: e.url, image: e.image, going: true },
      { onConflict: "user_id,event_key" }
    );
    return NextResponse.json({ id: data.id });
  }

  const c = body.custom;
  const title = text(c?.title, 200);
  const date = c?.date && DATE.test(c.date) ? c.date : null;
  if (!c || !title || !date) return NextResponse.json({ error: "bad_event" }, { status: 400 });
  const v = c.venue ?? null;
  const country = v?.countryCode && /^[A-Z]{2}$/.test(v.countryCode) ? v.countryCode : null;
  const details: PlanEvent = {
    time: c.time && TIME.test(c.time) ? c.time : null,
    venue: text(v?.name, 200),
    city: text(v?.address?.split(",").slice(-2, -1)[0], 100),
    place_id: v?.placeId && /^[A-Za-z0-9_-]{10,300}$/.test(v.placeId) ? v.placeId : null,
    lat: num(v?.lat, 90),
    lng: num(v?.lng, 180),
    category: CATEGORIES.includes(c.category ?? "") ? c.category : "other",
    url: null,
    image: null,
  };
  const { data, error } = await supabase
    .from("trip_plans")
    .insert({ kind: "event", title, event: details, country_code: country, countries: country ? [country] : [], start_date: date, end_date: date })
    .select("id")
    .single();
  if (error || !data) return NextResponse.json({ error: "not_saved" }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
