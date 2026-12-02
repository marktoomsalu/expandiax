import "server-only";
import { countryByCode } from "@/lib/countries";
import { flagGradientColors } from "@/lib/flagColors";
import { locatePlaces } from "@/lib/locatePlaces";
import { signMedia } from "@/lib/signedMedia";
import type { createClient } from "@/lib/supabase/server";
import type { CountryMedia, EventFull, VisitedCountryFull } from "@/lib/types";
import type { KeepsakesData } from "@/components/keepsakes/data";

type Supabase = ReturnType<typeof createClient>;

// What each keepsake is made from, out of someone's own ExpandiaX: their
// countries and a photo from each, the places in their best-known countries,
// their events, the memories that fall in one month, trips with their own
// words, the friend they share the most countries with. Anything they don't
// have enough of yet is left to the example (listed in `examples`).

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const thumb = (url: string, w: 384 | 828) => `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=72`;
const isImage = (m: { media_type: string }) => m.media_type === "image";
const norm = (s: string) => s.trim().toLowerCase();

const KIND: Record<string, string> = { concert: "Concert", festival: "Festival", sport: "Match", conference: "Conference", personal: "Big day", other: "Event" };
const TONES = ["pink", "orange", "plum", "blush"] as const;

function stubDate(d: string) {
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day} · ${m} · ${y}`;
}
function postmark(d: string) {
  return new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();
}
function shorten(text: string, max = 110) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : max).replace(/[,.;:!?-]+$/, "")}…`;
}

export async function loadKeepsakes(supabase: Supabase, userId: string): Promise<KeepsakesData> {
  const [{ data: profile }, { data: rawCountries }, { data: rawEvents }, { data: follows }] = await Promise.all([
    supabase.from("profiles").select("username, display_name, home_country_code").eq("id", userId).single(),
    supabase
      .from("visited_countries")
      .select("*, country_visits(*), country_cities(*), country_media!country_media_visited_country_id_fkey(*)")
      .eq("user_id", userId),
    supabase.from("events").select("*, event_media(*)").eq("user_id", userId).order("event_date", { ascending: false }).limit(60),
    supabase.from("follows").select("followee_id").eq("follower_id", userId),
  ]);
  const [countries, events] = await signMedia([(rawCountries ?? []) as VisitedCountryFull[], (rawEvents ?? []) as EventFull[]] as const);

  const real = countries.filter((c) => countryByCode(c.country_code));
  const world = real.map((c) => c.country_code);
  const examples: string[] = [];

  // A photo per country: its cover, or its first photo.
  const photoOf = (c: VisitedCountryFull): CountryMedia | undefined =>
    c.country_media.find((m) => m.id === c.cover_media_id && isImage(m)) ?? [...c.country_media].filter(isImage).sort((a, b) => a.display_order - b.display_order)[0];
  const countryPhoto: Record<string, string> = {};
  for (const c of real) {
    const p = photoOf(c);
    if (p) countryPhoto[c.country_code] = thumb(p.public_url, 384);
  }
  if (world.length < 3) examples.push("atlas");

  // The two countries with the most places, each place once, on the map.
  const countryMaps: KeepsakesData["countryMaps"] = {};
  const ranked = [...real].sort((a, b) => new Set(b.country_cities.map((x) => norm(x.city_name))).size - new Set(a.country_cities.map((x) => norm(x.city_name))).size).slice(0, 2);
  for (const c of ranked) {
    const located = await locatePlaces(supabase, c.country_cities, c.country_code);
    const seen = new Set<string>();
    const places = located
      .filter((x) => x.lat != null && x.lng != null && x.city_name.trim() && !seen.has(norm(x.city_name)) && seen.add(norm(x.city_name)))
      .map((x) => ({ name: x.city_name.trim(), lat: x.lat!, lng: x.lng! }));
    if (places.length >= 2) countryMaps[c.country_code] = { name: countryByCode(c.country_code)!.name, places };
  }
  if (!Object.keys(countryMaps).length) examples.push("terrain");

  // Encore stubs: the best-loved events first.
  const stubs = [...events]
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.event_date.localeCompare(a.event_date))
    .slice(0, 4)
    .map((e, i) => ({
      kind: KIND[e.event_type] ?? "Event",
      title: e.title,
      venue: e.venue || e.city,
      city: e.city || e.country_name,
      date: stubDate(e.event_date),
      seat: e.subtitle || "—",
      line: shorten(e.highlight || e.review || e.notes || "", 70),
      rating: Math.max(1, Math.round((e.rating ?? 8) / 2)),
      tone: TONES[i % TONES.length],
    }));
  if (!stubs.length) examples.push("stubs");

  // The calendar's page: the month of next year with the most of their memories in it.
  const now = new Date();
  const year = now.getFullYear() + 1;
  type Mem = { day: number; text: string; year: number; photo: string | null };
  const byMonth: Mem[][] = Array.from({ length: 12 }, () => []);
  for (const c of real) {
    for (const v of c.country_visits) {
      if (!v.visited_from || v.date_precision !== "day") continue;
      const d = new Date(`${v.visited_from}T12:00:00Z`);
      const media = c.country_media.find((m) => m.country_visit_id === v.id && isImage(m));
      byMonth[d.getUTCMonth()].push({ day: d.getUTCDate(), text: v.title || countryByCode(c.country_code)!.name, year: d.getUTCFullYear(), photo: media ? thumb(media.public_url, 828) : null });
    }
  }
  for (const e of events) {
    const d = new Date(`${e.event_date.slice(0, 10)}T12:00:00Z`);
    const media = e.event_media?.find(isImage);
    byMonth[d.getUTCMonth()].push({ day: d.getUTCDate(), text: e.title, year: d.getUTCFullYear(), photo: media ? thumb(media.public_url, 828) : null });
  }
  const month = byMonth.reduce((best, list, i) => (list.length > byMonth[best].length ? i : best), 0);
  const mems = byMonth[month].sort((a, b) => a.day - b.day).filter((m, i, a) => a.findIndex((x) => x.day === m.day) === i).slice(0, 8);
  const cover = mems.find((m) => m.photo);
  const calendar: KeepsakesData["calendar"] = {
    month: MONTHS[month],
    year,
    firstWeekday: (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7,
    days: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
    photo: cover?.photo ?? null,
    caption: cover ? `${cover.text} · ${MONTHS[month]} ${cover.year}` : "",
    memories: mems.map(({ day, text, year: y }) => ({ day, text, year: y })),
  };
  if (!mems.length) examples.push("calendar");

  // The friend they share the most countries with (for Our World, and the postcards).
  let friend: KeepsakesData["friend"] = null;
  const ids = (follows ?? []).map((f) => f.followee_id);
  if (ids.length) {
    const [{ data: theirs }, { data: people }] = await Promise.all([
      supabase.from("visited_countries").select("user_id, country_code").in("user_id", ids),
      supabase.from("profiles").select("id, display_name, username").in("id", ids),
    ]);
    const mine = new Set(world);
    const codes = new Map<string, string[]>();
    for (const r of theirs ?? []) codes.set(r.user_id, [...(codes.get(r.user_id) ?? []), r.country_code]);
    const best = [...codes.entries()].sort((a, b) => b[1].filter((c) => mine.has(c)).length - a[1].filter((c) => mine.has(c)).length)[0];
    const who = best && (people ?? []).find((p) => p.id === best[0]);
    if (best && who) friend = { name: (who.display_name || who.username).trim().split(" ")[0], codes: best[1] };
  }
  if (!friend) examples.push("ourworld");

  // Postcards: trips with their own words and a photo, newest first.
  const postcards: KeepsakesData["postcards"] = [];
  for (const c of real) {
    for (const v of c.country_visits) {
      const media = c.country_media.find((m) => m.country_visit_id === v.id && isImage(m));
      if (!v.highlight?.trim() || !media || !v.visited_from) continue;
      const first = [...c.country_cities].filter((x) => x.country_visit_id === v.id).sort((a, b) => a.position - b.position)[0];
      const [a, b] = flagGradientColors(c.country_code);
      postcards.push({
        place: first?.city_name || countryByCode(c.country_code)!.name,
        country: countryByCode(c.country_code)!.name,
        date: postmark(v.visited_from),
        photo: thumb(media.public_url, 828),
        note: shorten(v.highlight),
        to: friend?.name ?? "you",
        colors: [a, "#ffffff", b],
      });
    }
  }
  postcards.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  if (!postcards.length) examples.push("postcards");

  // The pocket atlas: each country and the year they first went.
  const magnets = real
    .map((c) => ({ code: c.country_code, year: Math.min(...c.country_visits.map((v) => v.year).filter(Boolean), 9999) }))
    .filter((m) => m.year < 9999)
    .sort((a, b) => a.year - b.year)
    .slice(-9);
  if (!magnets.length) examples.push("pocket");

  const name = ((profile?.display_name || profile?.username || "You") as string).trim().split(" ")[0];
  return {
    name,
    world,
    home: (profile?.home_country_code as string | null) ?? null,
    countryPhoto,
    countryMaps,
    events: stubs,
    calendar,
    postcards: postcards.slice(0, 3),
    friend,
    magnets,
    examples,
    own: true,
  };
}
