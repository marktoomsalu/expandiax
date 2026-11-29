import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { shareUser } from "@/lib/shareTokens";
import { pickResurfacedMemory, type OwnCountryLite, type OwnEventLite } from "@/lib/feedSections";
import { loadThenMemory } from "@/lib/thenMemory";
import { countryByCode } from "@/lib/countries";
import { buildWrapped, type WrappedEventRow, type WrappedVisit } from "@/lib/wrapped";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Home Screen widgets (ios/App/ExpandiaXWidgets), one each, each its own size:
// One to remember (small), Your year in numbers (medium) and Where your friends
// have been (large). Everything they show comes from this one call, signed in
// with the share key the app keeps in the shared keychain for the Share sheet.
// The phone draws the maps itself; this only says what to draw. Copy and
// choices live here, so they can change without a new app build.

const ORIGIN = "https://expandiax.com";

/** A photo at widget size, through the image optimiser (w must be one of Next's sizes). */
function sized(url: string | null | undefined, w = 640): string | null {
  if (!url) return null;
  if (url.includes("images.unsplash.com")) return `${url}${url.includes("?") ? "&" : "?"}w=${w}&q=78&auto=format&fm=jpg`;
  if (url.includes(".supabase.co/storage/")) return `${ORIGIN}/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=78`;
  return url;
}

type Visit = { id: string; year: number; visited_from: string | null; visited_to: string | null; date_precision: string; kind: string | null };
type CountryRow = Omit<OwnCountryLite, "country_visits"> & { country_visits: Visit[] };
type EventRow = OwnEventLite & { end_date: string | null; event_type: string | null; country_code: string | null };

export async function GET(request: NextRequest) {
  const userId = await shareUser(request);
  if (!userId) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const admin = createAdminClient();
  const now = new Date();
  const year = now.getUTCFullYear();

  const [{ data: profile }, { data: eventsRaw }, { data: countriesRaw }, { data: following }, { data: followers }, { data: blocked }] = await Promise.all([
    admin.from("profiles").select("username, display_name, home_country_code").eq("id", userId).maybeSingle(),
    admin
      .from("events")
      .select("id, title, event_date, end_date, event_type, country_code, cover_media_id, is_favourite, event_media!event_media_event_id_fkey(count)")
      .eq("user_id", userId),
    admin
      .from("visited_countries")
      .select("id, country_code, country_name, cover_media_id, is_favourite, country_media!country_media_visited_country_id_fkey(count), country_visits(id, year, visited_from, visited_to, date_precision, kind)")
      .eq("user_id", userId),
    admin.from("follows").select("followee_id").eq("follower_id", userId),
    admin.from("follows").select("follower_id").eq("followee_id", userId),
    admin.from("blocks").select("blocked_id").eq("blocker_id", userId),
  ]);

  const events: EventRow[] = (eventsRaw ?? []).map(({ event_media, ...e }) => ({
    ...(e as Omit<EventRow, "media_count">),
    media_count: (event_media as unknown as { count: number }[])[0]?.count ?? 0,
  }));
  const countries: CountryRow[] = (countriesRaw ?? []).map(({ country_media, ...c }) => ({
    ...(c as unknown as Omit<CountryRow, "media_count">),
    media_count: (country_media as unknown as { count: number }[])[0]?.count ?? 0,
  }));

  /* ---- One to remember (small): the same memory the feed shows today ---- */
  let memory: Record<string, unknown> | null = null;
  const picked = profile?.username ? pickResurfacedMemory(events, countries, userId, now) : null;
  if (picked) {
    const m = await loadThenMemory(admin as never, picked, now, userId);
    if (m) {
      const photo = m.photos[0];
      memory = {
        kind: m.kind,
        title: m.title,
        flag: m.flag ?? null,
        // "2 years ago today", "Last month", …
        when: m.eyebrow || "One to remember",
        date: m.dateLabel,
        photo: sized(photo?.url ?? m.stock?.raw ?? m.fallbackImage),
        focusX: photo?.focalX ?? 0.5,
        focusY: photo?.focalY ?? 0.5,
        // The flag's colours, for while the photo loads (or if there is none).
        colors: m.gradient,
        link: `${ORIGIN}${m.href}`,
      };
    }
  }

  /* ---- Your year in numbers (medium): counted the way Year Wrapped counts ---- */
  const visits: WrappedVisit[] = countries.flatMap((c) =>
    c.country_visits.map((v) => ({
      id: v.id,
      code: c.country_code,
      year: v.year,
      from: v.visited_from,
      to: v.visited_to,
      precision: v.date_precision ?? (v.visited_from ? "day" : "year"),
      kind: v.kind ?? "trip",
      places: [],
    }))
  );
  const eventRows: WrappedEventRow[] = events.map((e) => ({
    id: e.id,
    title: e.title,
    type: e.event_type ?? "other",
    date: e.event_date,
    endDate: e.end_date || null,
    venue: null,
    city: null,
    code: e.country_code || null,
    photo: null,
  }));
  const wrapped = buildWrapped({
    year,
    firstName: "",
    homeCode: profile?.home_country_code ?? null,
    visits,
    undatedCodes: countries.filter((c) => !c.country_visits.length).map((c) => c.country_code),
    events: eventRows,
    photos: [],
  });
  // Memories: the photos and videos they added this year (as "Memories added" on Stats).
  const from = `${year}-01-01T00:00:00Z`;
  const to = `${year + 1}-01-01T00:00:00Z`;
  const countryIds = countries.map((c) => c.id);
  const eventIds = events.map((e) => e.id);
  const [tripMedia, eventMedia] = await Promise.all([
    countryIds.length
      ? admin.from("country_media").select("id", { count: "exact", head: true }).in("visited_country_id", countryIds).gte("created_at", from).lt("created_at", to)
      : Promise.resolve({ count: 0 }),
    eventIds.length
      ? admin.from("event_media").select("id", { count: "exact", head: true }).in("event_id", eventIds).gte("created_at", from).lt("created_at", to)
      : Promise.resolve({ count: 0 }),
  ]);
  const yearStats = {
    year,
    // In the order they first came up this year (the first trip of the year first).
    countries: wrapped.countries.map((code) => ({ code, flag: countryByCode(code)?.flag ?? null, name: countryByCode(code)?.name ?? code })),
    trips: wrapped.trips,
    events: wrapped.events.length,
    memories: (tripMedia.count ?? 0) + (eventMedia.count ?? 0),
    link: `${ORIGIN}/stats?year=${year}`,
  };

  /* ---- Where your friends have been (large): the Explore map (friends = you follow each other) ---- */
  const followingIds = new Set((following ?? []).map((r) => r.followee_id as string));
  const blockedIds = new Set((blocked ?? []).map((r) => r.blocked_id as string));
  const friendIds = (followers ?? []).map((r) => r.follower_id as string).filter((id) => followingIds.has(id) && !blockedIds.has(id));
  let friends: { people: number; countries: number; codes: { code: string; n: number }[]; top: { code: string; name: string; flag: string | null; n: number }[]; link: string } = {
    people: 0,
    countries: 0,
    codes: [],
    top: [],
    link: `${ORIGIN}/feed?tab=explore`,
  };
  if (friendIds.length) {
    // Their public countries only, as Explore shows them.
    const { data: rows } = await admin.from("visited_countries").select("user_id, country_code").in("user_id", friendIds).eq("is_public", true).limit(5000);
    const by = new Map<string, Set<string>>();
    for (const r of (rows ?? []) as { user_id: string; country_code: string }[]) {
      (by.get(r.country_code) ?? by.set(r.country_code, new Set()).get(r.country_code)!).add(r.user_id);
    }
    const codes = [...by.entries()].map(([code, set]) => ({ code, n: set.size })).sort((a, b) => b.n - a.n || a.code.localeCompare(b.code));
    friends = {
      people: friendIds.length,
      countries: codes.length,
      codes,
      top: codes.slice(0, 3).map((c) => ({ ...c, name: countryByCode(c.code)?.name ?? c.code, flag: countryByCode(c.code)?.flag ?? null })),
      link: `${ORIGIN}/feed?tab=explore`,
    };
  }

  return NextResponse.json(
    { name: (profile?.display_name || profile?.username || "").split(" ")[0], memory, year: yearStats, friends, at: now.toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
