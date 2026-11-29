import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { shareUser } from "@/lib/shareTokens";
import { pickResurfacedMemory, type OwnCountryLite, type OwnEventLite } from "@/lib/feedSections";
import { loadThenMemory } from "@/lib/thenMemory";
import { countryByCode, TOTAL_COUNTRIES } from "@/lib/countries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Home Screen widgets (ios/App/ExpandiaXWidgets): everything the three of them
// show, in one call, signed in with the share key the app already keeps in the
// shared keychain for the Share sheet. The phone draws the globe and the map
// itself; this only says what to draw. Copy and choices live here, so they can
// change without a new app build.

const ORIGIN = "https://expandiax.com";

/** A photo at widget size, through the image optimiser (w must be one of Next's sizes: 128 for faces, 828 for photos). */
function sized(url: string | null | undefined, w = 828): string | null {
  if (!url) return null;
  if (url.includes("images.unsplash.com")) return `${url}${url.includes("?") ? "&" : "?"}w=${w}&q=78&auto=format&fm=jpg`;
  if (url.includes(".supabase.co/storage/")) return `${ORIGIN}/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=78`;
  return url;
}

type Visit = { id: string; year: number; visited_from: string | null; visited_to: string | null; date_precision: string; kind: string | null };
type CountryRow = Omit<OwnCountryLite, "country_visits"> & { country_visits: Visit[]; created_at: string };

const visitDay = (v: Visit) => v.visited_to ?? v.visited_from ?? `${v.year}-07-01`;

export async function GET(request: NextRequest) {
  const userId = await shareUser(request);
  if (!userId) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const admin = createAdminClient();
  const now = new Date();

  const [{ data: profile }, { data: eventsRaw }, { data: countriesRaw }, { data: following }, { data: followers }, { data: blocked }] = await Promise.all([
    admin.from("profiles").select("username, display_name, home_country_code").eq("id", userId).maybeSingle(),
    admin.from("events").select("id, title, event_date, cover_media_id, is_favourite, event_media!event_media_event_id_fkey(count)").eq("user_id", userId),
    admin
      .from("visited_countries")
      .select("id, country_code, country_name, cover_media_id, is_favourite, created_at, country_media!country_media_visited_country_id_fkey(count), country_visits(id, year, visited_from, visited_to, date_precision, kind)")
      .eq("user_id", userId),
    admin.from("follows").select("followee_id").eq("follower_id", userId),
    admin.from("follows").select("follower_id").eq("followee_id", userId),
    admin.from("blocks").select("blocked_id").eq("blocker_id", userId),
  ]);

  const events: OwnEventLite[] = (eventsRaw ?? []).map(({ event_media, ...e }) => ({
    ...(e as Omit<OwnEventLite, "media_count">),
    media_count: (event_media as unknown as { count: number }[])[0]?.count ?? 0,
  }));
  const countries: CountryRow[] = (countriesRaw ?? []).map(({ country_media, ...c }) => ({
    ...(c as unknown as Omit<CountryRow, "media_count">),
    media_count: (country_media as unknown as { count: number }[])[0]?.count ?? 0,
  }));

  /* ---- One to remember: the same memory the feed shows today ---- */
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
        place: m.place,
        words: m.words,
        photo: sized(photo?.url ?? m.stock?.raw ?? m.fallbackImage),
        focusX: photo?.focalX ?? 0.5,
        focusY: photo?.focalY ?? 0.5,
        credit: !photo && m.stock ? `${m.stock.author} · Unsplash` : null,
        // The flag's colours, for while the photo loads (or if there is none).
        colors: m.gradient,
        link: `${ORIGIN}${m.href}`,
      };
    }
  }

  /* ---- Your world ---- */
  const codes = [...new Set(countries.map((c) => c.country_code))];
  const continents = new Set(codes.map((c) => countryByCode(c)?.continent).filter(Boolean)).size;
  const trips = countries.reduce((n, c) => n + c.country_visits.filter((v) => v.kind !== "lived").length, 0);
  const latest = countries
    .map((c) => ({ c, day: c.country_visits.map(visitDay).sort().at(-1) ?? c.created_at.slice(0, 10) }))
    .sort((a, b) => b.day.localeCompare(a.day))[0];
  const world = {
    countries: codes.length,
    percent: Math.round((codes.length / TOTAL_COUNTRIES) * 1000) / 10,
    trips,
    events: events.length,
    continents,
    codes,
    home: profile?.home_country_code ?? null,
    latest: latest ? { code: latest.c.country_code, name: latest.c.country_name, flag: countryByCode(latest.c.country_code)?.flag ?? null } : null,
    link: `${ORIGIN}/my-world`,
  };

  /* ---- Where your friends have been (friends = you follow each other) ---- */
  const followingIds = new Set((following ?? []).map((r) => r.followee_id as string));
  const blockedIds = new Set((blocked ?? []).map((r) => r.blocked_id as string));
  const friendIds = (followers ?? []).map((r) => r.follower_id as string).filter((id) => followingIds.has(id) && !blockedIds.has(id));
  let friends: Record<string, unknown> = { people: 0, countries: 0, codes: [], recent: [], faces: [], link: `${ORIGIN}/feed?tab=explore` };
  if (friendIds.length) {
    const [{ data: rows }, { data: people }] = await Promise.all([
      admin
        .from("visited_countries")
        .select("user_id, country_code, country_name, country_visits(id, year, visited_from, visited_to, date_precision, kind, is_public)")
        .in("user_id", friendIds)
        .eq("is_public", true)
        .limit(5000),
      admin.from("profiles").select("id, username, display_name, avatar_url").in("id", friendIds),
    ]);
    const who = new Map((people ?? []).map((p) => [p.id as string, p as { id: string; username: string; display_name: string | null; avatar_url: string | null }]));
    const by = new Map<string, Set<string>>();
    const trips: { user: string; code: string; name: string; day: string; precision: string }[] = [];
    for (const r of (rows ?? []) as { user_id: string; country_code: string; country_name: string; country_visits: (Visit & { is_public: boolean })[] }[]) {
      (by.get(r.country_code) ?? by.set(r.country_code, new Set()).get(r.country_code)!).add(r.user_id);
      for (const v of r.country_visits ?? []) {
        if (v.is_public === false || v.kind === "lived") continue;
        trips.push({ user: r.user_id, code: r.country_code, name: r.country_name, day: visitDay(v), precision: v.date_precision });
      }
    }
    const today = now.toISOString().slice(0, 10);
    // Their latest trips that have happened (not plans), one per friend.
    const seen = new Set<string>();
    const recent = trips
      .filter((t) => t.day <= today)
      .sort((a, b) => b.day.localeCompare(a.day))
      .filter((t) => (seen.has(t.user) ? false : (seen.add(t.user), true)))
      .slice(0, 3);
    // Avatars are in the public bucket: no signing needed.
    const avatar = new Map([...who.values()].map((p) => [p.id, p.avatar_url]));
    const month = (t: (typeof trips)[number]) =>
      t.precision === "year" ? t.day.slice(0, 4) : new Date(`${t.day}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
    const nameOf = (id: string) => (who.get(id)?.display_name || who.get(id)?.username || "A friend").split(" ")[0];
    friends = {
      people: friendIds.length,
      countries: by.size,
      codes: [...by.entries()].map(([code, set]) => ({ code, n: set.size })).sort((a, b) => b.n - a.n),
      recent: recent.map((t) => ({
        name: nameOf(t.user),
        code: t.code,
        country: t.name,
        flag: countryByCode(t.code)?.flag ?? null,
        when: month(t),
        avatar: sized(avatar.get(t.user), 128),
      })),
      // A few faces for the stack: those with the latest trips first.
      faces: [...new Set([...recent.map((t) => t.user), ...friendIds])].slice(0, 4).map((id) => ({ name: nameOf(id), avatar: sized(avatar.get(id), 128) })),
      link: `${ORIGIN}/feed?tab=explore`,
    };
  }

  return NextResponse.json(
    { name: (profile?.display_name || profile?.username || "").split(" ")[0], memory, world, friends, at: now.toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
