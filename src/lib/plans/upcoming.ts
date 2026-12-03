import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export { upcomingHref } from "./core";
import { nearbyFromTicketmaster, type NearbyCategory, type TicketmasterEvent } from "@/lib/concerts";

// Upcoming events' own pages: what the event is (a copy of its listing,
// kept in upcoming_events) and its "Good to know".

export type GoodToKnow = { doors?: string; start?: string; bags?: string; bottles?: string; getting_there?: string; rules?: string; other?: string };
export const INFO_FIELDS: { key: keyof GoodToKnow; label: string }[] = [
  { key: "doors", label: "Doors" },
  { key: "start", label: "Starts" },
  { key: "bags", label: "Bags" },
  { key: "bottles", label: "Water bottles" },
  { key: "getting_there", label: "Getting there" },
  { key: "rules", label: "House rules" },
  { key: "other", label: "Also good to know" },
];

export type Upcoming = {
  event_key: string;
  name: string;
  event_date: string;
  start_time: string | null;
  venue: string;
  city: string;
  country_code: string | null;
  category: NearbyCategory;
  url: string | null;
  image: string | null;
  info: GoodToKnow;
  info_from: "" | "organiser" | "listing";
  info_updated_at: string | null;
};

const CATEGORIES: NearbyCategory[] = ["music", "festival", "sport", "conference", "arts", "other"];
const https = (u: unknown, max = 1000) => (typeof u === "string" && /^https:\/\//.test(u) ? u.slice(0, max) : null);
const text = (u: unknown, max: number) => (typeof u === "string" ? u.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A listing's details passed in a card's link, checked and trimmed (used only until the page has its own copy). */
export function snapshotFrom(key: string, q: Record<string, string | undefined>): Omit<Upcoming, "info" | "info_from" | "info_updated_at"> | null {
  const name = text(q.n, 200);
  const date = q.d && /^\d{4}-\d{2}-\d{2}$/.test(q.d) ? q.d : null;
  if (!name || !date) return null;
  return {
    event_key: key,
    name,
    event_date: date,
    start_time: q.t && /^\d{2}:\d{2}$/.test(q.t) ? q.t : null,
    venue: text(q.v, 200),
    city: text(q.c, 100),
    country_code: q.cc && /^[A-Z]{2}$/.test(q.cc) ? q.cc : null,
    category: CATEGORIES.includes(q.cat as NearbyCategory) ? (q.cat as NearbyCategory) : "other",
    url: https(q.u),
    image: https(q.i),
  };
}

type TmDetail = TicketmasterEvent & {
  pleaseNote?: string;
  info?: string;
  dates?: TicketmasterEvent["dates"] & { access?: { startDateTime?: string } };
  _embedded?: NonNullable<TicketmasterEvent["_embedded"]> & {
    venues?: (NonNullable<NonNullable<TicketmasterEvent["_embedded"]>["venues"]>[number] & {
      address?: { line1?: string };
      generalInfo?: { generalRule?: string; childRule?: string };
      parkingDetail?: string;
    })[];
  };
};

/** Good to know from Ticketmaster's own notes: the venue's rules, parking, the event's "please note". */
export function infoFromTicketmaster(e: TmDetail): GoodToKnow {
  const v = e._embedded?.venues?.[0];
  const info: GoodToKnow = {};
  const start = e.dates?.start?.localTime?.slice(0, 5);
  if (start) info.start = start;
  const doors = e.dates?.access?.startDateTime?.match(/T(\d{2}:\d{2})/)?.[1];
  if (doors) info.doors = doors;
  const rules = [v?.generalInfo?.generalRule, e.pleaseNote].map((s) => text(s, 600)).filter(Boolean).join(" ");
  if (rules) {
    info.rules = rules.slice(0, 600);
    if (/\bbag/i.test(rules)) info.bags = sentenceAbout(rules, /\bbags?\b|backpack/i);
    if (/bottle/i.test(rules)) info.bottles = sentenceAbout(rules, /bottle/i);
  }
  const there = [v?.address?.line1, v?.parkingDetail].map((s) => text(s, 300)).filter(Boolean).join(". ");
  if (there) info.getting_there = there.slice(0, 400);
  if (e.info) info.other = text(e.info, 600);
  for (const k of Object.keys(info) as (keyof GoodToKnow)[]) if (!info[k]) delete info[k];
  return info;
}

function sentenceAbout(s: string, re: RegExp): string {
  return (s.split(/(?<=[.!?])\s+/).find((x) => re.test(x)) ?? "").slice(0, 240);
}

async function ticketmasterDetail(key: string): Promise<TmDetail | null> {
  if (!key.startsWith("tm-") || !process.env.TICKETMASTER_API_KEY) return null;
  const r = await fetch(`https://app.ticketmaster.com/discovery/v2/events/${encodeURIComponent(key.slice(3))}.json?apikey=${process.env.TICKETMASTER_API_KEY}&locale=*`, { next: { revalidate: 60 * 60 * 12 } }).catch(() => null);
  return r?.ok ? ((await r.json()) as TmDetail) : null;
}

/**
 * The event's page copy: kept one, or made now from Ticketmaster (for its
 * listings, with Good to know) or from the card's link. Null if unknown.
 */
export async function ensureUpcoming(admin: SupabaseClient, key: string, snapshot: ReturnType<typeof snapshotFrom>): Promise<Upcoming | null> {
  const { data: kept } = await admin.from("upcoming_events").select("*").eq("event_key", key).maybeSingle();
  if (kept) return kept as Upcoming;
  const tm = await ticketmasterDetail(key);
  const base = tm ? nearbyFromTicketmaster(tm) : null;
  const row: Upcoming | null = base
    ? {
        event_key: key,
        name: base.name.slice(0, 200),
        event_date: base.date,
        start_time: base.time,
        venue: base.venue.slice(0, 200),
        city: base.city.slice(0, 100),
        country_code: base.countryCode,
        category: base.category,
        url: https(base.url),
        image: https(base.image),
        info: infoFromTicketmaster(tm!),
        info_from: "listing" as const,
        info_updated_at: new Date().toISOString(),
      }
    : snapshot
      ? { ...snapshot, info: {}, info_from: "" as const, info_updated_at: null }
      : null;
  if (!row) return null;
  const { data } = await admin.from("upcoming_events").upsert(row, { onConflict: "event_key", ignoreDuplicates: false }).select("*").single();
  return (data as Upcoming | null) ?? (row as Upcoming);
}
