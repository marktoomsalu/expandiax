// What ChatGPT and Claude can ask ExpandiaX about the person who connected
// (the MCP server at /mcp). Read-only: their own world, and of their friends
// only what those friends share publicly, as Explore shows it. No photos.

import { createAdminClient } from "@/lib/supabase/admin";
import { COUNTRIES, countryByCode, TOTAL_COUNTRIES } from "@/lib/countries";
import { buildWrapped, type WrappedEventRow, type WrappedVisit } from "@/lib/wrapped";
import { pickResurfacedMemory, type OwnCountryLite, type OwnEventLite } from "@/lib/feedSections";
import { loadThenMemory } from "@/lib/thenMemory";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const EVENT_TYPES = ["concert", "festival", "sport", "conference", "personal", "other"];

export const TOOLS = [
  {
    name: "get_my_world",
    title: "My world",
    description:
      "The person's ExpandiaX world: how many countries they've been to (and what share of the world's 196), continents, trips and events, their home country, and every country with its trips. Use it for questions like 'how many countries have I been to' or 'where have I been in Asia'.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "My world", ...READ_ONLY },
  },
  {
    name: "get_trips",
    title: "My trips",
    description: "The person's trips, newest first, with dates, the places they went and their own note. Optionally only one country or one year.",
    inputSchema: {
      type: "object",
      properties: {
        country: { type: "string", description: "A country name or two-letter code, e.g. 'Italy' or 'IT'." },
        year: { type: "integer", description: "Only trips in this year, e.g. 2025." },
      },
      additionalProperties: false,
    },
    annotations: { title: "My trips", ...READ_ONLY },
  },
  {
    name: "get_events",
    title: "My events",
    description: "Concerts, festivals, matches and other big days the person has logged, newest first, with date, venue, city and country. Optionally one year or one type.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer", description: "Only events in this year." },
        type: { type: "string", enum: EVENT_TYPES, description: "Only this kind of event." },
      },
      additionalProperties: false,
    },
    annotations: { title: "My events", ...READ_ONLY },
  },
  {
    name: "get_year_in_numbers",
    title: "My year in numbers",
    description: "One year of the person's travels, counted the way ExpandiaX Year Wrapped counts: countries (in the order they first came up), new countries, trips, events, days away and the busiest month.",
    inputSchema: {
      type: "object",
      properties: { year: { type: "integer", description: "The year; this year if left out." } },
      additionalProperties: false,
    },
    annotations: { title: "My year in numbers", ...READ_ONLY },
  },
  {
    name: "where_friends_have_been",
    title: "Where my friends have been",
    description:
      "Where the person's friends (people they follow who follow them back) have been, from what those friends share publicly. With a country: which friends have been there, to ask them about it. Without: the countries most friends have been to.",
    inputSchema: {
      type: "object",
      properties: { country: { type: "string", description: "A country name or two-letter code." } },
      additionalProperties: false,
    },
    annotations: { title: "Where my friends have been", ...READ_ONLY },
  },
  {
    name: "one_to_remember",
    title: "One to remember",
    description: "Today's memory from the person's past: the same trip or event ExpandiaX shows them today (an anniversary when there is one), with when it was and their own words.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "One to remember", ...READ_ONLY },
  },
];

type Visit = { id: string; year: number; visited_from: string | null; visited_to: string | null; date_precision: string | null; kind: string | null; highlight: string | null; is_public?: boolean };
type CountryRow = { id: string; country_code: string; country_name: string; cover_media_id: string | null; is_favourite: boolean; country_visits: Visit[] };

/** "Italy", "italy", "IT" → "IT". */
function codeOf(input: string | undefined): string | null {
  if (!input) return null;
  const t = input.trim();
  if (/^[A-Za-z]{2}$/.test(t) && countryByCode(t.toUpperCase())) return t.toUpperCase();
  const low = t.toLowerCase();
  return COUNTRIES.find((c) => c.name.toLowerCase() === low)?.code ?? COUNTRIES.find((c) => c.name.toLowerCase().includes(low))?.code ?? null;
}

const visitEnd = (v: Visit) => v.visited_to ?? v.visited_from ?? `${v.year}-07-01`;
const tripInYear = (v: Visit, year: number) => (v.visited_from ? Number(v.visited_from.slice(0, 4)) <= year && Number((v.visited_to ?? v.visited_from).slice(0, 4)) >= year : v.year === year);

async function own(userId: string) {
  const admin = createAdminClient();
  const [{ data: profile }, { data: countries }, { data: events }] = await Promise.all([
    admin.from("profiles").select("username, display_name, home_country_code").eq("id", userId).maybeSingle(),
    admin
      .from("visited_countries")
      .select("id, country_code, country_name, cover_media_id, is_favourite, country_media!country_media_visited_country_id_fkey(count), country_visits(id, year, visited_from, visited_to, date_precision, kind, highlight)")
      .eq("user_id", userId),
    admin
      .from("events")
      .select("id, title, event_date, end_date, event_type, venue, city, country_code, country_name, cover_media_id, is_favourite, event_media!event_media_event_id_fkey(count)")
      .eq("user_id", userId)
      .order("event_date", { ascending: false }),
  ]);
  const cs = (countries ?? []) as unknown as (CountryRow & { country_media: { count: number }[] })[];
  const ids = cs.map((c) => c.id);
  const { data: cities } = ids.length
    ? await admin.from("country_cities").select("country_visit_id, city_name, position").in("visited_country_id", ids).order("position")
    : { data: [] };
  const places = new Map<string, string[]>();
  for (const c of cities ?? []) if (c.country_visit_id) places.set(c.country_visit_id as string, [...(places.get(c.country_visit_id as string) ?? []), c.city_name as string]);
  return { profile, countries: cs, events: (events ?? []) as unknown as (Record<string, unknown> & { event_media: { count: number }[] })[], places };
}

async function myWorld(userId: string) {
  const { profile, countries, events } = await own(userId);
  const codes = countries.map((c) => c.country_code);
  const continents = new Set(codes.map((c) => countryByCode(c)?.continent).filter(Boolean));
  const trips = countries.reduce((n, c) => n + c.country_visits.filter((v) => v.kind !== "lived").length, 0);
  const list = countries
    .map((c) => ({
      country: c.country_name,
      code: c.country_code,
      continent: countryByCode(c.country_code)?.continent ?? null,
      trips: c.country_visits.filter((v) => v.kind !== "lived").length,
      lived_there: c.country_visits.some((v) => v.kind === "lived"),
      last_visit: c.country_visits.map(visitEnd).sort().at(-1) ?? null,
    }))
    .sort((a, b) => (b.last_visit ?? "").localeCompare(a.last_visit ?? ""));
  return {
    name: profile?.display_name ?? profile?.username ?? null,
    home_country: profile?.home_country_code ? countryByCode(profile.home_country_code)?.name ?? null : null,
    countries: codes.length,
    share_of_world: `${Math.round((codes.length / TOTAL_COUNTRIES) * 1000) / 10}% of ${TOTAL_COUNTRIES} countries`,
    continents: [...continents],
    trips,
    events: events.length,
    every_country: list,
  };
}

async function myTrips(userId: string, args: { country?: string; year?: number }) {
  const { countries, places } = await own(userId);
  const code = codeOf(args.country);
  if (args.country && !code) return { error: `No country called "${args.country}".` };
  const out = countries
    .filter((c) => !code || c.country_code === code)
    .flatMap((c) =>
      c.country_visits
        .filter((v) => !args.year || tripInYear(v, args.year))
        .map((v) => ({
          country: c.country_name,
          from: v.visited_from,
          to: v.visited_to,
          year: v.year,
          dates_known: v.date_precision ?? (v.visited_from ? "day" : "year"),
          kind: v.kind === "lived" ? "lived there" : "trip",
          places: places.get(v.id) ?? [],
          their_note: v.highlight?.trim() || null,
          sort: visitEnd(v),
        }))
    )
    .sort((a, b) => b.sort.localeCompare(a.sort))
    .map((t) => {
      const { sort, ...rest } = t;
      void sort;
      return rest;
    });
  return { trips: out.length, list: out.slice(0, 200) };
}

async function myEvents(userId: string, args: { year?: number; type?: string }) {
  const { events } = await own(userId);
  const out = events
    .filter((e) => (!args.year || String(e.event_date).startsWith(String(args.year))) && (!args.type || e.event_type === args.type))
    .map((e) => ({ title: e.title, type: e.event_type, date: e.event_date, end_date: e.end_date || null, venue: e.venue || null, city: e.city || null, country: e.country_name || null }));
  return { events: out.length, list: out.slice(0, 200) };
}

async function yearInNumbers(userId: string, args: { year?: number }) {
  const year = args.year ?? new Date().getUTCFullYear();
  const { profile, countries, events } = await own(userId);
  const visits: WrappedVisit[] = countries.flatMap((c) =>
    c.country_visits.map((v) => ({ id: v.id, code: c.country_code, year: v.year, from: v.visited_from, to: v.visited_to, precision: v.date_precision ?? (v.visited_from ? "day" : "year"), kind: v.kind ?? "trip", places: [] }))
  );
  const rows: WrappedEventRow[] = events.map((e) => ({
    id: e.id as string,
    title: e.title as string,
    type: (e.event_type as string) ?? "other",
    date: e.event_date as string,
    endDate: (e.end_date as string) || null,
    venue: (e.venue as string) || null,
    city: (e.city as string) || null,
    code: (e.country_code as string) || null,
    photo: null,
  }));
  const w = buildWrapped({ year, firstName: "", homeCode: profile?.home_country_code ?? null, visits, undatedCodes: countries.filter((c) => !c.country_visits.length).map((c) => c.country_code), events: rows, photos: [] });
  const name = (c: string) => countryByCode(c)?.name ?? c;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return {
    year,
    countries: w.countries.map(name),
    new_countries: w.newCountries.map(name),
    continents: w.continents,
    trips: w.trips,
    events: w.events.map((e) => ({ title: e.title, type: e.type, date: e.date })),
    days_away: w.daysAway,
    busiest_month: w.busiestMonth ? MONTHS[w.busiestMonth.month - 1] ?? null : null,
    year_before: w.previous,
    some_dates_unknown: w.partial,
  };
}

async function friendsBeen(userId: string, args: { country?: string }) {
  const admin = createAdminClient();
  const code = codeOf(args.country);
  if (args.country && !code) return { error: `No country called "${args.country}".` };
  const [{ data: following }, { data: followers }, { data: blocked }] = await Promise.all([
    admin.from("follows").select("followee_id").eq("follower_id", userId),
    admin.from("follows").select("follower_id").eq("followee_id", userId),
    admin.from("blocks").select("blocked_id").eq("blocker_id", userId),
  ]);
  const followingIds = new Set((following ?? []).map((r) => r.followee_id as string));
  const blockedIds = new Set((blocked ?? []).map((r) => r.blocked_id as string));
  const friendIds = (followers ?? []).map((r) => r.follower_id as string).filter((id) => followingIds.has(id) && !blockedIds.has(id));
  if (!friendIds.length) return { friends: 0, note: "No friends on ExpandiaX yet: friends are people you follow who follow you back." };
  let q = admin.from("visited_countries").select("user_id, country_code, country_name").in("user_id", friendIds).eq("is_public", true).limit(5000);
  if (code) q = q.eq("country_code", code);
  const [{ data: rows }, { data: people }] = await Promise.all([q, admin.from("profiles").select("id, username, display_name").in("id", friendIds)]);
  const who = new Map((people ?? []).map((p) => [p.id as string, (p.display_name as string) || `@${p.username}`]));
  if (code) {
    const been = [...new Set((rows ?? []).map((r) => r.user_id as string))].map((id) => who.get(id)).filter(Boolean);
    return { country: countryByCode(code)?.name, friends_who_have_been: been, of_friends: friendIds.length };
  }
  const by = new Map<string, Set<string>>();
  for (const r of rows ?? []) (by.get(r.country_code as string) ?? by.set(r.country_code as string, new Set()).get(r.country_code as string)!).add(r.user_id as string);
  const top = [...by.entries()].map(([c, s]) => ({ country: countryByCode(c)?.name ?? c, friends: s.size })).sort((a, b) => b.friends - a.friends);
  return { friends: friendIds.length, countries_between_them: by.size, most_visited: top.slice(0, 25) };
}

async function oneToRemember(userId: string) {
  const { profile, countries, events } = await own(userId);
  const ownEvents: OwnEventLite[] = events.map((e) => ({
    id: e.id as string,
    title: e.title as string,
    event_date: e.event_date as string,
    cover_media_id: (e.cover_media_id as string) ?? null,
    is_favourite: !!e.is_favourite,
    media_count: e.event_media?.[0]?.count ?? 0,
  }));
  const ownCountries: OwnCountryLite[] = countries.map((c) => ({
    id: c.id,
    country_code: c.country_code,
    country_name: c.country_name,
    cover_media_id: c.cover_media_id,
    is_favourite: c.is_favourite,
    media_count: c.country_media?.[0]?.count ?? 0,
    country_visits: c.country_visits.map((v) => ({ year: v.year, visited_from: v.visited_from, visited_to: v.visited_to, date_precision: v.date_precision ?? "year" })),
  }));
  const now = new Date();
  const picked = profile?.username ? pickResurfacedMemory(ownEvents, ownCountries, userId, now) : null;
  if (!picked) return { memory: null, note: "Nothing to remember yet: add a trip or an event first." };
  const m = await loadThenMemory(createAdminClient() as never, picked, now, userId);
  if (!m) return { memory: null };
  return { when: m.eyebrow, title: m.title, kind: m.kind, date: m.dateLabel, place: m.place, their_words: m.words, link: `https://expandiax.com${m.href}` };
}

export async function callTool(userId: string, name: string, args: Record<string, unknown>): Promise<unknown> {
  const year = typeof args.year === "number" ? Math.trunc(args.year) : undefined;
  switch (name) {
    case "get_my_world":
      return myWorld(userId);
    case "get_trips":
      return myTrips(userId, { country: typeof args.country === "string" ? args.country : undefined, year });
    case "get_events":
      return myEvents(userId, { year, type: typeof args.type === "string" && EVENT_TYPES.includes(args.type) ? args.type : undefined });
    case "get_year_in_numbers":
      return yearInNumbers(userId, { year });
    case "where_friends_have_been":
      return friendsBeen(userId, { country: typeof args.country === "string" ? args.country : undefined });
    case "one_to_remember":
      return oneToRemember(userId);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
