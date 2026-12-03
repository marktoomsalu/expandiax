import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { PlanPlace, TripPlan } from "./core";

type Supabase = ReturnType<typeof createClient>;

export type Person = { id: string; username: string; display_name: string; avatar_url: string | null };
export type MemberStatus = "joined" | "invited" | "requested";
export type Member = Person & { status: MemberStatus; has_ticket: boolean; owner: boolean; joined_at: string | null; became_visit_id: string | null };
export type Poll = { id: string; question: string; options: string[]; by: string; created_at: string; votes: { user_id: string; choice: number }[] };
export type Message = { id: string; user_id: string; body: string; created_at: string };
export type Together = { members: Member[]; votes: { place_id: string; user_id: string; created_at: string }[]; polls: Poll[]; messages: Message[] };

/** Your plans (yours and the ones you're on or invited to), soonest first. */
export async function loadPlans(supabase: Supabase, userId: string): Promise<(TripPlan & { count: number; myStatus: MemberStatus })[]> {
  const { data, error } = await supabase.from("plan_members").select("status, trip_plans(*, trip_plan_places(count))").eq("user_id", userId).in("status", ["joined", "invited"]);
  if (error) {
    // Before planning together (migration 094): your own plans.
    const { data: own } = await supabase.from("trip_plans").select("*, trip_plan_places(count)").eq("user_id", userId).order("start_date");
    return ((own ?? []) as (TripPlan & { trip_plan_places: { count: number }[] })[]).map(({ trip_plan_places, ...p }) => ({ ...p, count: trip_plan_places?.[0]?.count ?? 0, myStatus: "joined" as const }));
  }
  type Row = { status: MemberStatus; trip_plans: (TripPlan & { trip_plan_places: { count: number }[] }) | null };
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.trip_plans)
    .map(({ status, trip_plans }) => {
      const { trip_plan_places, ...p } = trip_plans!;
      return { ...p, count: trip_plan_places?.[0]?.count ?? 0, myStatus: status };
    })
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

/** A plan you're on (or invited to), with its list in order. */
export async function loadPlan(supabase: Supabase, userId: string, id: string): Promise<{ plan: TripPlan; places: (PlanPlace & { user_id: string; day: string | null; position: number })[]; myStatus: MemberStatus } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ data: plan }, { data: places }, { data: me }] = await Promise.all([
    supabase.from("trip_plans").select("*").eq("id", id).maybeSingle(),
    supabase.from("trip_plan_places").select("*").eq("plan_id", id).order("created_at"),
    supabase.from("plan_members").select("status").eq("plan_id", id).eq("user_id", userId).maybeSingle(),
  ]);
  if (!plan) return null;
  const owner = (plan as TripPlan).user_id === userId;
  return { plan: plan as TripPlan, places: (places ?? []) as (PlanPlace & { user_id: string; day: string | null; position: number })[], myStatus: owner ? "joined" : ((me?.status as MemberStatus | undefined) ?? "invited") };
}

/** Who's on a plan, their votes, the group's questions and the chat. */
export async function loadTogether(supabase: Supabase, plan: TripPlan): Promise<Together> {
  const [{ data: members }, { data: votes }, { data: polls }, { data: pollVotes }, { data: messages }] = await Promise.all([
    supabase.from("plan_members").select("user_id, status, has_ticket, joined_at, became_visit_id").eq("plan_id", plan.id),
    supabase.from("plan_votes").select("place_id, user_id, created_at").eq("plan_id", plan.id),
    supabase.from("plan_polls").select("id, question, options, user_id, created_at").eq("plan_id", plan.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("plan_poll_votes").select("poll_id, user_id, choice").eq("plan_id", plan.id),
    supabase.from("plan_messages").select("id, user_id, body, created_at").eq("plan_id", plan.id).order("created_at", { ascending: false }).limit(80),
  ]);
  const rows = (members ?? []) as { user_id: string; status: MemberStatus; has_ticket: boolean; joined_at: string | null; became_visit_id: string | null }[];
  const ids = [...new Set([...rows.map((m) => m.user_id), plan.user_id])];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", ids) : { data: [] };
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));
  const list: Member[] = rows
    .map((m) => {
      const p = byId.get(m.user_id);
      return p ? { ...p, status: m.status, has_ticket: m.has_ticket, owner: m.user_id === plan.user_id, joined_at: m.joined_at, became_visit_id: m.became_visit_id } : null;
    })
    .filter((m): m is Member => !!m)
    // The owner first, then in the order they joined.
    .sort((a, b) => Number(b.owner) - Number(a.owner) || (a.joined_at ?? "9").localeCompare(b.joined_at ?? "9"));
  const pv = (pollVotes ?? []) as { poll_id: string; user_id: string; choice: number }[];
  return {
    members: list,
    votes: (votes ?? []) as Together["votes"],
    polls: ((polls ?? []) as { id: string; question: string; options: unknown; user_id: string; created_at: string }[]).map((p) => ({
      id: p.id,
      question: p.question,
      options: Array.isArray(p.options) ? p.options.map(String) : [],
      by: p.user_id,
      created_at: p.created_at,
      votes: pv.filter((v) => v.poll_id === p.id).map((v) => ({ user_id: v.user_id, choice: v.choice })),
    })),
    messages: ((messages ?? []) as Message[]).reverse(),
  };
}

/** The next plan that isn't over: for the card on My World. */
export async function nextPlan(supabase: Supabase, userId: string, today: string): Promise<TripPlan | null> {
  const plans = await loadPlans(supabase, userId);
  return plans.find((p) => p.myStatus === "joined" && p.end_date >= today) ?? null;
}

/** People you could invite: those you follow and who follow you, ones who've been there or want to go first. */
export async function inviteCandidates(supabase: Supabase, userId: string, countryCode: string | null): Promise<(Person & { note: string })[]> {
  const [{ data: following }, { data: followers }] = await Promise.all([
    supabase.from("follows").select("followee_id").eq("follower_id", userId).limit(500),
    supabase.from("follows").select("follower_id").eq("followee_id", userId).limit(500),
  ]);
  const ids = [...new Set([...(following ?? []).map((f) => f.followee_id as string), ...(followers ?? []).map((f) => f.follower_id as string)])].filter((id) => id !== userId);
  if (!ids.length) return [];
  const [{ data: people }, { data: been }, { data: dreams }] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", ids.slice(0, 300)),
    countryCode ? supabase.from("visited_countries").select("user_id").eq("country_code", countryCode).in("user_id", ids.slice(0, 300)) : Promise.resolve({ data: [] }),
    countryCode ? supabase.from("want_to_go").select("user_id").eq("country_code", countryCode).in("user_id", ids.slice(0, 300)) : Promise.resolve({ data: [] }),
  ]);
  const beenSet = new Set(((been ?? []) as { user_id: string }[]).map((r) => r.user_id));
  const dreamSet = new Set(((dreams ?? []) as { user_id: string }[]).map((r) => r.user_id));
  return ((people ?? []) as Person[])
    .map((p) => ({ ...p, note: beenSet.has(p.id) ? "Has been there" : dreamSet.has(p.id) ? "Wants to go there" : "" }))
    .sort((a, b) => Number(!!b.note) - Number(!!a.note) || a.display_name.localeCompare(b.display_name));
}

export type BeenThere = {
  person: Person;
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
  const byId = new Map((people ?? []).map((p) => [p.id as string, p as Person]));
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
