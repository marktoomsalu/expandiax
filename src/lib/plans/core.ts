// Future trips ("I'm going", kept in trip_plans) and upcoming events: pure
// helpers shared by the pages and the reminders.

/** A trip you're going on: a country and dates, before it becomes a trip in your world. */
export type TripPlan = {
  id: string;
  user_id: string;
  country_code: string | null;
  start_date: string; // yyyy-mm-dd
  end_date: string;
  became_visit_id: string | null;
  welcome_sent_at: string | null;
  created_at: string;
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
