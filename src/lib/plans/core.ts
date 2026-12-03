// Before you go: trip plans and their lists (migration 092). Pure helpers,
// shared by the pages, the API and the reminders.

export type PlaceCategory = "sight" | "food" | "cafe" | "drink" | "nature" | "beach" | "activity" | "shop" | "stay" | "place";
export type PlaceSource = "you" | "google" | "tip" | "suggestion" | "link";

/** A trip's stop: a place picked on Google Maps (or OpenStreetMap). */
export type Stop = { name: string; place_id: string | null; lat: number | null; lng: number | null; country_code: string | null; scale: "country" | "area" | "place" };

/** An event's details on its plan (from the listing, or written by you). */
export type PlanEvent = { time?: string | null; venue?: string; city?: string; place_id?: string | null; lat?: number | null; lng?: number | null; category?: string; url?: string | null; image?: string | null };

export type Checklist = { tickets?: boolean; getting_there?: boolean; stay?: boolean };

export type TripPlan = {
  id: string;
  user_id: string;
  kind: "trip" | "event";
  title: string;
  country_code: string | null;
  countries: string[];
  stops: Stop[];
  event_key: string | null;
  event: PlanEvent;
  checklist: Checklist;
  places: string;
  start_date: string; // yyyy-mm-dd
  end_date: string;
  became_visit_id: string | null;
  welcome_sent_at: string | null;
  created_at: string;
};

export type PlanPlace = {
  id: string;
  plan_id: string;
  name: string;
  category: PlaceCategory;
  address: string;
  lat: number | null;
  lng: number | null;
  note: string;
  source: PlaceSource;
  source_label: string;
  url: string | null;
  google_place_id: string | null;
  done: boolean;
  created_at: string;
};

/** A place about to be added to a list (from search, Google, a tip, a suggestion). */
export type NewPlace = {
  name: string;
  category: PlaceCategory;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  note?: string;
  source: PlaceSource;
  source_label?: string;
  url?: string | null;
  google_place_id?: string | null;
};

export const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  sight: "Sight",
  food: "Restaurant",
  cafe: "Café",
  drink: "Bar",
  nature: "Nature",
  beach: "Beach",
  activity: "Thing to do",
  shop: "Shop",
  stay: "Stay",
  place: "Place",
};

const DAY = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** Today as yyyy-mm-dd in a time zone (the phone's), UTC if unknown. */
export function todayIn(timeZone: string | null | undefined, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** Whole days from one date to another (negative when it's past). */
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

/** How many days the trip lasts, both ends counted (12–19 June is 8). */
export const tripLength = (p: Pick<TripPlan, "start_date" | "end_date">) => daysBetween(p.start_date, p.end_date) + 1;

export type PlanPhase = "upcoming" | "now" | "over";

export function planPhase(p: Pick<TripPlan, "start_date" | "end_date">, today: string): PlanPhase {
  if (today < p.start_date) return "upcoming";
  if (today <= p.end_date) return "now";
  return "over";
}

/** "In 58 days", "Tomorrow", "Day 3 of 8", "Back since 2 days". */
export function countdownLabel(p: Pick<TripPlan, "start_date" | "end_date">, today: string): string {
  const phase = planPhase(p, today);
  if (phase === "upcoming") {
    const n = daysBetween(today, p.start_date);
    if (n === 1) return "Tomorrow";
    if (n < 14) return `In ${n} days`;
    if (n < 60) return `In ${Math.round(n / 7)} weeks`;
    return `In ${Math.round(n / 30.4)} months`;
  }
  if (phase === "now") return `Day ${daysBetween(p.start_date, today) + 1} of ${tripLength(p)}`;
  const n = daysBetween(p.end_date, today);
  return n === 1 ? "Back since yesterday" : `Back for ${n} days`;
}

/** "12–19 Jun 2027", "28 Jun – 3 Jul 2027", "30 Dec 2027 – 4 Jan 2028". */
export function dateRangeLabel(start: string, end: string): string {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  if (start === end) return f(start, { day: "numeric", month: "short", year: "numeric" });
  if (start.slice(0, 4) !== end.slice(0, 4)) return `${f(start, { day: "numeric", month: "short", year: "numeric" })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
  if (start.slice(0, 7) !== end.slice(0, 7)) return `${f(start, { day: "numeric", month: "short" })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
  return `${Number(start.slice(8))}–${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** The towns written for a plan, as a list ("Naxos, Paros" → ["Naxos", "Paros"]). */
export const planTowns = (places: string) =>
  places
    .split(/[,;/]|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);

/** OpenStreetMap's key/value for a place (Photon gives them) as one of our categories. */
export function categoryFromOsm(key: string | undefined, value: string | undefined): PlaceCategory {
  const k = (key ?? "").toLowerCase();
  const v = (value ?? "").toLowerCase();
  if (k === "amenity") {
    if (["restaurant", "fast_food", "food_court", "ice_cream"].includes(v)) return "food";
    if (["cafe"].includes(v)) return "cafe";
    if (["bar", "pub", "biergarten", "nightclub"].includes(v)) return "drink";
    if (["theatre", "cinema", "arts_centre"].includes(v)) return "activity";
    if (["place_of_worship", "fountain"].includes(v)) return "sight";
  }
  if (k === "tourism") {
    if (["hotel", "hostel", "guest_house", "apartment", "camp_site", "motel", "chalet"].includes(v)) return "stay";
    if (["museum", "gallery", "attraction", "viewpoint", "artwork", "zoo", "aquarium", "theme_park"].includes(v)) return v === "zoo" || v === "aquarium" || v === "theme_park" ? "activity" : "sight";
  }
  if (k === "historic") return "sight";
  if (k === "natural") return v === "beach" ? "beach" : "nature";
  if (k === "leisure") return v === "park" || v === "nature_reserve" || v === "garden" ? "nature" : v === "beach_resort" ? "beach" : "activity";
  if (k === "shop") return "shop";
  if (k === "sport") return "activity";
  return "place";
}

/** A guess from a place's own name and note ("Plaka beach", "Café Sperl"), for imports with no type. */
export function categoryFromText(text: string): PlaceCategory {
  const t = text.toLowerCase();
  // Whole words, letters like é included (\b treats them as edges).
  const has = (words: string) => new RegExp(`(?<!\\p{L})(${words})(?!\\p{L})`, "u").test(t);
  if (has("beach|plage|playa|praia|strand|paralia")) return "beach";
  if (has("café|cafe|coffee|kaffee|kahvila|espresso|bakery|patisserie|konditorei")) return "cafe";
  if (has("bar|pub|brewery|wine|cocktails?|taproom|beer")) return "drink";
  if (has("restaurant|ristorante|trattoria|taverna|tavern|bistro|brasserie|pizzeria|pizza|sushi|ramen|grill|kitchen|food|osteria|izakaya|eatery")) return "food";
  if (has("museum|gallery|cathedral|church|castle|palace|temple|monastery|tower|fort|ruins?|monument|basilica|mosque|old town")) return "sight";
  if (has("park|garden|lake|mountain|waterfall|national park|forest|trail|hike|canyon|gorge|island|cave")) return "nature";
  if (has("hotel|hostel|apartments?|villa|resort|airbnb|guesthouse")) return "stay";
  if (has("market|shop|store|boutique|mall")) return "shop";
  if (has("tour|kayak|dive|diving|surf|spa|cinema|theater|theatre|concert|club|zoo|aquarium")) return "activity";
  return "place";
}

/**
 * Whether "Welcome home" is due for a plan: the day after it ends (or up
 * to five days later, if the phone was quiet), once, from 10 in the
 * morning in their time zone, unless it's already been added to their world.
 */
export function welcomeDue(p: Pick<TripPlan, "end_date" | "welcome_sent_at" | "became_visit_id">, timeZone: string | null, now = new Date()): boolean {
  if (p.welcome_sent_at || p.became_visit_id) return false;
  const today = todayIn(timeZone, now);
  const since = daysBetween(p.end_date, today);
  if (since < 1 || since > 5) return false;
  return localHourIn(timeZone, now) >= 10 && localHourIn(timeZone, now) < 21;
}

/** Whether "it was last night, add your photos" is due for an event someone was going to. */
export function afterEventDue(e: { event_date: string; going: boolean; after_nudged_at: string | null }, timeZone: string | null, now = new Date()): boolean {
  if (!e.going || e.after_nudged_at) return false;
  const since = daysBetween(e.event_date, todayIn(timeZone, now));
  if (since < 1 || since > 3) return false;
  const h = localHourIn(timeZone, now);
  return h >= 10 && h < 21;
}

function localHourIn(timeZone: string | null | undefined, now: Date): number {
  try {
    return Number(new Intl.DateTimeFormat("en-GB", { timeZone: timeZone || "UTC", hour: "2-digit", hourCycle: "h23" }).format(now));
  } catch {
    return now.getUTCHours();
  }
}

/** The link from an event card to its page, carrying the listing so the page can show it straight away. */
export function upcomingHref(e: { key: string; name: string; date: string; time?: string | null; venue: string; city: string; countryCode: string | null; category: string; url: string | null; image: string | null }): string {
  const qs = new URLSearchParams({ n: e.name, d: e.date, v: e.venue, c: e.city, cat: e.category });
  if (e.time) qs.set("t", e.time);
  if (e.countryCode) qs.set("cc", e.countryCode);
  if (e.url) qs.set("u", e.url);
  if (e.image) qs.set("i", e.image);
  return `/upcoming/${encodeURIComponent(e.key)}?${qs}`;
}

/** What a plan is called: the event's name, or the trip's stops ("Naxos and Paros"), or its country. */
export function planName(p: Pick<TripPlan, "kind" | "title" | "stops" | "places">, countryName: (code: string) => string | undefined, code: string | null): string {
  if (p.kind === "event") return p.title || "Your event";
  const towns = (p.stops ?? []).filter((s) => s.scale !== "country").map((s) => s.name);
  const named = towns.length ? towns : planTowns(p.places);
  if (named.length === 1) return named[0];
  if (named.length === 2) return `${named[0]} and ${named[1]}`;
  if (named.length > 2) return `${named[0]}, ${named[1]} and ${named.length - 2} more`;
  return (code && countryName(code)) || "Your trip";
}

/** Google Maps' own link for a place (opens the app on a phone). */
export const mapsPlaceUrl = (name: string, placeId?: string | null) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}${placeId ? `&query_place_id=${encodeURIComponent(placeId)}` : ""}`;
/** Directions there in Google Maps, from wherever the phone is. */
export const mapsDirectionsUrl = (name: string, placeId?: string | null) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(name)}${placeId ? `&destination_place_id=${encodeURIComponent(placeId)}` : ""}`;

/** Metres between two points. */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** "400 m", "1.2 km". */
export const distanceLabel = (m: number) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`);

/** A place found while typing (Google Maps, or OpenStreetMap with its spot already known). */
export type PlaceOption = {
  id: string;
  main: string;
  secondary: string;
  kind: string;
  google: boolean;
  place?: PickedPlaceLite;
};

/** A place someone picked: where it is and in which country. */
export type PickedPlaceLite = { placeId: string | null; name: string; address: string; lat: number; lng: number; countryCode: string | null; scale: "country" | "area" | "place"; category: PlaceCategory; kind: string };
