import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { PlanPlace, TripPlan } from "./core";

type Supabase = ReturnType<typeof createClient>;

export async function loadPlans(supabase: Supabase, userId: string): Promise<(TripPlan & { count: number })[]> {
  const { data } = await supabase.from("trip_plans").select("*, trip_plan_places(count)").eq("user_id", userId).order("start_date");
  return ((data ?? []) as (TripPlan & { trip_plan_places: { count: number }[] })[]).map(({ trip_plan_places, ...p }) => ({ ...p, count: trip_plan_places?.[0]?.count ?? 0 }));
}

export async function loadPlan(supabase: Supabase, userId: string, id: string): Promise<{ plan: TripPlan; places: PlanPlace[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ data: plan }, { data: places }] = await Promise.all([
    supabase.from("trip_plans").select("*").eq("id", id).eq("user_id", userId).maybeSingle(),
    supabase.from("trip_plan_places").select("*").eq("plan_id", id).order("created_at"),
  ]);
  return plan ? { plan: plan as TripPlan, places: (places ?? []) as PlanPlace[] } : null;
}

/** The next trip that isn't over: for the card on My World. */
export async function nextPlan(supabase: Supabase, userId: string, today: string): Promise<TripPlan | null> {
  const { data } = await supabase.from("trip_plans").select("*").eq("user_id", userId).gte("end_date", today).order("start_date").limit(1).maybeSingle();
  return (data as TripPlan | null) ?? null;
}

export type BeenThere = {
  person: { id: string; username: string; display_name: string; avatar_url: string | null };
  year: number | null;
  highlight: string;
  towns: { name: string; lat: number | null; lng: number | null }[];
};

/**
 * People you follow who've been to the country (as much as they let you
 * see), most recent first: their latest trip's memory and the towns.
 */
export async function peopleWhoveBeen(supabase: Supabase, userId: string, code: string, limit = 6): Promise<BeenThere[]> {
  const { data: follows } = await supabase.from("follows").select("followee_id").eq("follower_id", userId);
  const ids = (follows ?? []).map((f) => f.followee_id as string);
  if (!ids.length) return [];
  const { data } = await supabase
    .from("visited_countries")
    .select("user_id, country_visits(year, visited_from, highlight), country_cities(city_name, lat, lng)")
    .eq("country_code", code)
    .in("user_id", ids.slice(0, 500));
  type Row = { user_id: string; country_visits: { year: number | null; visited_from: string | null; highlight: string | null }[]; country_cities: { city_name: string; lat: number | null; lng: number | null }[] };
  const rows = (data ?? []) as Row[];
  if (!rows.length) return [];
  const { data: people } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", rows.map((r) => r.user_id));
  const byId = new Map((people ?? []).map((p) => [p.id as string, p as BeenThere["person"]]));
  const out: BeenThere[] = [];
  for (const r of rows) {
    const person = byId.get(r.user_id);
    if (!person) continue;
    const visits = [...(r.country_visits ?? [])].sort((a, b) => (b.visited_from ?? `${b.year ?? 0}`).localeCompare(a.visited_from ?? `${a.year ?? 0}`));
    const seen = new Set<string>();
    const towns = (r.country_cities ?? []).filter((c) => {
      const k = c.city_name?.trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    out.push({
      person,
      year: visits[0]?.year ?? (visits[0]?.visited_from ? Number(visits[0].visited_from.slice(0, 4)) : null),
      highlight: (visits.find((v) => v.highlight?.trim())?.highlight ?? "").trim(),
      towns: towns.slice(0, 4).map((t) => ({ name: t.city_name.trim(), lat: t.lat, lng: t.lng })),
    });
  }
  // Ones with something to say first, then the most recent.
  return out.sort((a, b) => Number(!!b.highlight) - Number(!!a.highlight) || (b.year ?? 0) - (a.year ?? 0)).slice(0, limit);
}
