"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion, Reorder } from "framer-motion";
import { CalendarPlus, Check, ChevronRight, Heart, MessageCircle, MoreHorizontal, Plus, Send, Sparkles, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_LABEL, mapsPlaceUrl, type NewPlace, type PickedPlaceLite, type PlanPlace, type Stop } from "@/lib/plans/core";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";
import { addPlaces } from "./AddToPlan";
import { GoogleMapsPin, GoogleSheet } from "./GoogleSheet";
import { PlacePicker } from "./PlacePicker";
import { PlanMap, type PlanMapPoint } from "./PlanMap";
import { Avatar, Burst, LiveRefresh, spring, type Face } from "./TogetherParts";

export type BoardPlace = PlanPlace & { user_id: string; day: string | null; position: number };
type Poll = { id: string; question: string; options: string[]; by: string; created_at: string; votes: { user_id: string; choice: number }[] };
type Message = { id: string; user_id: string; body: string; created_at: string };
export type Tab = "ideas" | "map" | "days" | "together";

const TAB_LABEL: Record<Tab, string> = { ideas: "Ideas", map: "Map", days: "Day by day", together: "Together" };
const DAY = 86_400_000;

function daysOf(start: string, end: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${start}T00:00:00Z`); t <= Date.parse(`${end}T00:00:00Z`) && out.length < 31; t += DAY) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
const dayShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });
const dayLong = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
function ago(iso: string): string {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : d < 7 ? `${d} days` : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function mapsLink(p: PlanPlace, area: string): string {
  if (p.google_place_id) return mapsPlaceUrl(p.name, p.google_place_id);
  if (p.url) return p.url;
  return mapsPlaceUrl(p.lat !== null && p.lng !== null ? `${p.name} ${p.lat},${p.lng}` : [p.name, p.address || area].join(", "));
}

/**
 * A plan's shared board: ideas everyone adds and loves, the map, the days
 * in order, and the group (questions, what's new, chat). Changes are
 * shown at once and saved behind; others' changes arrive by themselves.
 */
export function PlanBoard({
  plan,
  places,
  members,
  votes,
  polls,
  messages,
  me,
  canEdit,
  countries,
  near,
  areaName,
  countryName,
  stops,
  tabs,
  google,
  openGoogle,
  googleResult,
}: {
  plan: { id: string; start_date: string; end_date: string };
  places: BoardPlace[];
  members: Face[];
  votes: { place_id: string; user_id: string; created_at: string }[];
  polls: Poll[];
  messages: Message[];
  me: string;
  canEdit: boolean;
  countries: string[];
  near: { lat: number; lng: number } | null;
  areaName: string;
  countryName: string;
  stops: Stop[];
  tabs: Tab[];
  google: boolean;
  openGoogle?: boolean;
  googleResult?: string;
}) {
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const people = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const together = members.length > 1;

  return (
    <section className="mt-6" aria-label="Your plan">
      {together && <LiveRefresh />}
      <div className="sticky top-[calc(env(safe-area-inset-top)+3.5rem)] z-20 -mx-5 bg-canvas/85 px-5 pb-2 pt-2 backdrop-blur-md">
        <LayoutGroup id={`tabs-${plan.id}`}>
          <div className="relative grid rounded-full bg-raised p-1 text-[13px] font-semibold" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist">
            {tabs.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("relative z-10 rounded-full py-2 transition-colors", tab === k ? "text-ink" : "text-muted hover:text-ink")}>
                {tab === k && <motion.span layoutId="plan-tab" className="absolute inset-0 -z-10 rounded-full bg-surface shadow-sm" transition={spring} />}
                {TAB_LABEL[k]}
                {k === "together" && messages.length > 0 && tab !== "together" && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
              </button>
            ))}
          </div>
        </LayoutGroup>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: "easeOut" }}>
          {tab === "ideas" && (
            <Ideas plan={plan} places={places} votes={votes} people={people} me={me} canEdit={canEdit} together={together} countries={countries} near={near} areaName={areaName} countryName={countryName} google={google} openGoogle={openGoogle} googleResult={googleResult} />
          )}
          {tab === "map" && <MapTab places={places} stops={stops} />}
          {tab === "days" && <Days plan={plan} places={places} people={people} canEdit={canEdit} areaName={areaName} />}
          {tab === "together" && <Group planId={plan.id} places={places} votes={votes} polls={polls} messages={messages} members={members} people={people} me={me} canEdit={canEdit} />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/* ---------------------------------------------------------------- Ideas */

function Ideas({
  plan,
  places,
  votes,
  people,
  me,
  canEdit,
  together,
  countries,
  near,
  areaName,
  countryName,
  google,
  openGoogle,
  googleResult,
}: {
  plan: { id: string; start_date: string; end_date: string };
  places: BoardPlace[];
  votes: { place_id: string; user_id: string }[];
  people: Map<string, Face>;
  me: string;
  canEdit: boolean;
  together: boolean;
  countries: string[];
  near: { lat: number; lng: number } | null;
  areaName: string;
  countryName: string;
  google: boolean;
  openGoogle?: boolean;
  googleResult?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(places);
  const [mine, setMine] = useState(() => new Map(places.map((p) => [p.id, votes.filter((v) => v.place_id === p.id).map((v) => v.user_id)])));
  const [burst, setBurst] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sheet, setSheet] = useState(!!openGoogle);
  const days = daysOf(plan.start_date, plan.end_date);

  useEffect(() => {
    setItems(places);
    setMine(new Map(places.map((p) => [p.id, votes.filter((v) => v.place_id === p.id).map((v) => v.user_id)])));
  }, [places, votes]);

  async function add(p: NewPlace) {
    const n = await addPlaces(plan.id, [p]);
    setNote(n ? null : `${p.name} is already on your list.`);
    router.refresh();
  }
  const fromPick = (p: PickedPlaceLite) =>
    add({ name: p.name, category: p.category, address: p.address, lat: p.lat, lng: p.lng, google_place_id: p.placeId, source: p.placeId ? "google" : "you", source_label: p.placeId ? "Google Maps" : "" });
  async function addLink(url: string) {
    const r = await fetch(`/api/plans/link?url=${encodeURIComponent(url)}`)
      .then((x) => x.json())
      .catch(() => ({}));
    if (!r.place) {
      setNote("That link doesn't show a place. Open the place in Google Maps, tap Share, and copy the link.");
      return;
    }
    await add({ name: r.place.name, category: r.place.category, lat: r.place.lat, lng: r.place.lng, url: r.place.url, source: "link", source_label: "Google Maps" });
  }

  async function vote(p: BoardPlace) {
    const had = (mine.get(p.id) ?? []).includes(me);
    setMine((m) => new Map(m).set(p.id, had ? (m.get(p.id) ?? []).filter((x) => x !== me) : [...(m.get(p.id) ?? []), me]));
    if (!had) {
      setBurst(p.id);
      setTimeout(() => setBurst(null), 600);
    }
    const supabase = createClient();
    if (had) await supabase.from("plan_votes").delete().eq("place_id", p.id).eq("user_id", me);
    else await supabase.from("plan_votes").insert({ place_id: p.id, plan_id: plan.id });
  }

  async function update(p: BoardPlace, patch: Partial<Pick<BoardPlace, "done" | "day" | "position">>) {
    setItems((l) => l.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    setMenu(null);
    await createClient().from("trip_plan_places").update(patch).eq("id", p.id);
    router.refresh();
  }
  async function remove(p: BoardPlace) {
    setItems((l) => l.filter((x) => x.id !== p.id));
    setMenu(null);
    await createClient().from("trip_plan_places").delete().eq("id", p.id);
    router.refresh();
  }

  // Most-loved first (when planning together), then in the order added.
  const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done) || (together ? (mine.get(b.id)?.length ?? 0) - (mine.get(a.id)?.length ?? 0) : 0) || a.created_at.localeCompare(b.created_at));

  return (
    <div className="pt-3">
      {canEdit && (
        <>
          <PlacePicker mode="place" countries={countries} near={near} onPick={fromPick} onLink={addLink} onPlain={(t) => add({ name: t, category: "place", source: "you" })} placeholder={`Add a café, sight or beach near ${areaName}…`} />
          {note && <p className="mt-2 text-xs text-muted">{note}</p>}
        </>
      )}
      {together && items.length > 0 && <p className="mt-3 text-xs text-muted">Everyone adds ideas. Tap ♥ on the ones you&rsquo;d go to.</p>}

      {items.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-line px-5 py-8 text-center">
          <Sparkles size={20} className="mx-auto text-accent" aria-hidden />
          <p className="mt-2 font-serif text-xl">Start with one place</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">A café you&rsquo;ve heard of, a beach, a view. Search above, or bring your Google Maps lists.</p>
        </div>
      ) : (
        <motion.ul layout className="mt-3 space-y-2.5">
          {sorted.map((p) => {
            const voters = (mine.get(p.id) ?? []).map((id) => people.get(id)).filter((x): x is Face => !!x);
            const loved = voters.some((v) => v.id === me);
            const by = people.get(p.user_id);
            const from = p.source === "you" ? "" : p.source_label || (p.source === "google" || p.source === "link" ? "Google Maps" : "");
            const sub = [p.address.split(",").slice(0, 2).join(",").trim(), from].filter(Boolean).join(" · ") || CATEGORY_LABEL[p.category];
            return (
              <motion.li key={p.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className={cn("relative rounded-2xl border border-line bg-surface p-2 pr-2.5 shadow-sm", p.done && "opacity-60")}>
                <div className="flex items-center gap-3">
                  <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-white", p.done ? "bg-raised text-muted" : "bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c]")}>
                    {p.done ? <Check size={20} aria-hidden /> : <CategoryIcon category={p.category} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <a href={mapsLink(p, areaName)} target="_blank" rel="noopener noreferrer" className={cn("block truncate text-sm font-semibold hover:text-accent", p.done && "line-through")}>
                      {p.name}
                    </a>
                    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                      {together && by && <Avatar p={by} size={14} className="ring-0" />}
                      <span className="truncate">
                        {sub}
                        {p.day && ` · ${dayShort(p.day)}`}
                      </span>
                    </span>
                    {together && voters.length > 0 && (
                      <span className="mt-1.5 flex items-center">
                        {voters.map((v) => (
                          <motion.span key={v.id} layout initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="-ml-1 first:ml-0">
                            <Avatar p={v} size={16} className="ring-1" />
                          </motion.span>
                        ))}
                      </span>
                    )}
                  </span>
                  {canEdit && (
                    <>
                      <motion.button type="button" whileTap={{ scale: 0.8 }} onClick={() => vote(p)} aria-pressed={loved} aria-label={loved ? `Unlove ${p.name}` : `Love ${p.name}`} className={cn("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full", loved ? "bg-accent text-white" : "bg-raised text-muted hover:text-accent")}>
                        <motion.span key={String(loved)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring}>
                          <Heart size={16} className={cn(loved && "fill-white")} />
                        </motion.span>
                        <Burst show={burst === p.id} />
                      </motion.button>
                      <button type="button" onClick={() => setMenu(menu === p.id ? null : p.id)} aria-label={`More for ${p.name}`} aria-expanded={menu === p.id} className="flex h-10 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink">
                        <MoreHorizontal size={17} />
                      </button>
                    </>
                  )}
                </div>
                <AnimatePresence>
                  {menu === p.id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line px-1 pt-2">
                        <label className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
                          <CalendarPlus size={13} aria-hidden />
                          <select value={p.day ?? ""} onChange={(e) => update(p, { day: e.target.value || null, position: 999 })} className="bg-transparent outline-none" aria-label="Plan it for a day">
                            <option value="">Plan for a day</option>
                            {days.map((d) => (
                              <option key={d} value={d}>
                                {dayLong(d)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button type="button" onClick={() => update(p, { done: !p.done })} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
                          <Check size={13} aria-hidden /> {p.done ? "Not done" : "Been there"}
                        </button>
                        <button type="button" onClick={() => remove(p)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">
                          <Trash2 size={13} aria-hidden /> Remove
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </motion.ul>
      )}

      {google && canEdit && countries[0] && (
        <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => setSheet(true)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-left hover:border-accent">
          <GoogleMapsPin size={26} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Bring your Google Maps places</span>
            <span className="block text-xs text-muted">Your saved places in {countryName}, added as ideas</span>
          </span>
          <ChevronRight size={16} className="text-muted" aria-hidden />
        </motion.button>
      )}
      {sheet && countries[0] && <GoogleSheet planId={plan.id} countryName={countryName} result={googleResult} onClose={() => setSheet(false)} onAdded={() => router.refresh()} />}
    </div>
  );
}

/* ---------------------------------------------------------------- Map */

function MapTab({ places, stops }: { places: BoardPlace[]; stops: Stop[] }) {
  const points: PlanMapPoint[] = [
    ...stops.filter((s) => s.lat !== null && s.lng !== null && s.scale !== "country").map((s, i) => ({ id: `stop-${i}`, name: s.name, lat: s.lat!, lng: s.lng!, stop: true })),
    ...places.filter((p) => p.lat !== null && p.lng !== null).map((p) => ({ id: p.id, name: p.name, lat: p.lat!, lng: p.lng!, note: CATEGORY_LABEL[p.category] })),
  ];
  if (!points.length)
    return (
      <div className="mt-3 rounded-3xl border border-dashed border-line px-5 py-10 text-center">
        <p className="font-serif text-xl">Nothing on the map yet</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Add places from Google Maps and they appear here, with the route between your stops.</p>
      </div>
    );
  return (
    <div className="mt-3">
      <PlanMap points={points} />
      <p className="mt-2 text-center text-[11px] text-muted">Pink: your stops, in order. Purple: ideas. Tap a pin for its name.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- Days */

function Days({ plan, places, people, canEdit, areaName }: { plan: { id: string; start_date: string; end_date: string }; places: BoardPlace[]; people: Map<string, Face>; canEdit: boolean; areaName: string }) {
  const router = useRouter();
  const days = daysOf(plan.start_date, plan.end_date);
  const firstWithPlans = days.find((d) => places.some((p) => p.day === d)) ?? days[0];
  const [day, setDay] = useState(firstWithPlans);
  const [order, setOrder] = useState<BoardPlace[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    setOrder(places.filter((p) => p.day === day).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)));
  }, [places, day]);

  const unplanned = places.filter((p) => !p.day && !p.done);

  function reorder(next: BoardPlace[]) {
    setOrder(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const supabase = createClient();
      await Promise.all(next.map((p, i) => supabase.from("trip_plan_places").update({ position: i }).eq("id", p.id)));
    }, 500);
  }
  async function assign(p: BoardPlace, d: string | null) {
    await createClient().from("trip_plan_places").update({ day: d, position: d ? order.length : 0 }).eq("id", p.id);
    router.refresh();
  }

  return (
    <div className="pt-3">
      <LayoutGroup id={`days-${plan.id}`}>
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {days.map((d, i) => {
            const n = places.filter((p) => p.day === d).length;
            return (
              <motion.button key={d} type="button" whileTap={{ scale: 0.94 }} onClick={() => setDay(d)} className={cn("relative shrink-0 rounded-2xl px-3.5 py-2 text-left text-xs font-semibold", day === d ? "text-white" : "bg-raised text-muted")}>
                {day === d && <motion.span layoutId="day-pill" className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c]" transition={spring} />}
                <span className="relative block text-[10px] uppercase tracking-wide opacity-80">Day {i + 1}</span>
                <span className="relative block">
                  {dayShort(d)}
                  {n > 0 && <span className={cn("ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]", day === d ? "bg-white/25" : "bg-accent-soft text-accent")}>{n}</span>}
                </span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      <p className="mt-4 font-serif text-xl">{dayLong(day)}</p>
      {order.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing planned yet. Pick from your ideas below.</p>
      ) : (
        <Reorder.Group axis="y" values={order} onReorder={canEdit ? reorder : () => {}} className="mt-3 space-y-2">
          {order.map((p, i) => (
            <Reorder.Item key={p.id} value={p} dragListener={canEdit} whileDrag={{ scale: 1.03, boxShadow: "0 12px 30px rgba(0,0,0,.15)" }} className={cn("flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3", canEdit && "cursor-grab active:cursor-grabbing")}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <a href={mapsLink(p, areaName)} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-semibold hover:text-accent">
                  {p.name}
                </a>
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  {people.get(p.user_id) && <Avatar p={people.get(p.user_id)!} size={13} className="ring-0" />} {CATEGORY_LABEL[p.category]}
                </span>
              </span>
              {canEdit && (
                <>
                  <button type="button" onClick={() => assign(p, null)} aria-label={`Take ${p.name} off this day`} className="rounded-full p-1.5 text-muted/70 hover:text-ink">
                    <X size={14} />
                  </button>
                  <span className="flex flex-col gap-0.5 opacity-40" aria-hidden>
                    <span className="h-0.5 w-4 rounded bg-ink" />
                    <span className="h-0.5 w-4 rounded bg-ink" />
                  </span>
                </>
              )}
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {canEdit && unplanned.length > 0 && (
        <>
          <p className="eyebrow mt-6">Add from your ideas</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unplanned.map((p) => (
              <motion.button key={p.id} type="button" layout whileTap={{ scale: 0.92 }} onClick={() => assign(p, day)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold hover:border-accent hover:text-accent">
                <Plus size={12} aria-hidden /> {p.name}
              </motion.button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Together */

function Group({
  planId,
  places,
  votes,
  polls,
  messages,
  members,
  people,
  me,
  canEdit,
}: {
  planId: string;
  places: BoardPlace[];
  votes: { place_id: string; user_id: string; created_at: string }[];
  polls: Poll[];
  messages: Message[];
  members: Face[];
  people: Map<string, Face>;
  me: string;
  canEdit: boolean;
}) {
  const feed = useMemo(() => {
    const byPlace = new Map(places.map((p) => [p.id, p.name]));
    const items: { who: string; text: string; at: string }[] = [
      ...places.map((p) => ({ who: p.user_id, text: `added ${p.name}`, at: p.created_at })),
      ...votes.filter((v) => byPlace.has(v.place_id)).map((v) => ({ who: v.user_id, text: `${v.user_id === me ? "love" : "loves"} ${byPlace.get(v.place_id)}`, at: v.created_at })),
      ...polls.map((q) => ({ who: q.by, text: `asked: ${q.question}`, at: q.created_at })),
    ];
    return items.filter((i) => people.has(i.who)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  }, [places, votes, polls, people, me]);

  return (
    <div className="pt-3">
      <div className="flex items-center gap-2">
        <span className="flex">
          {members.slice(0, 6).map((m, i) => (
            <Avatar key={m.id} p={m} size={30} className={i ? "-ml-2" : ""} />
          ))}
        </span>
        <span className="text-xs text-muted">{members.length === 1 ? "Invite friends to plan with you (Invite, at the top)" : `${members.length} planning`}</span>
      </div>

      <Polls planId={planId} polls={polls} people={people} me={me} canEdit={canEdit} />

      {feed.length > 0 && (
        <>
          <h3 className="mt-7 font-serif text-xl">What&rsquo;s new</h3>
          <ul className="mt-3 space-y-3">
            {feed.map((f, i) => (
              <motion.li key={`${f.who}-${f.at}-${i}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-start gap-3">
                <Avatar p={people.get(f.who)!} size={30} />
                <p className="min-w-0 flex-1 text-sm leading-snug">
                  <b className="font-semibold">{f.who === me ? "You" : people.get(f.who)!.display_name.split(" ")[0]}</b> <span className="text-muted">{f.text}</span>
                  <span className="block text-[11px] text-muted">{ago(f.at)}</span>
                </p>
              </motion.li>
            ))}
          </ul>
        </>
      )}

      <Chat planId={planId} messages={messages} people={people} me={me} canEdit={canEdit} solo={members.length === 1} />
    </div>
  );
}

function Polls({ planId, polls, people, me, canEdit }: { planId: string; polls: Poll[]; people: Map<string, Face>; me: string; canEdit: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [mine, setMine] = useState<Record<string, number>>(() => Object.fromEntries(polls.flatMap((p) => p.votes.filter((v) => v.user_id === me).map((v) => [p.id, v.choice]))));

  async function ask() {
    const options = opts.map((o) => o.trim()).filter(Boolean).slice(0, 6);
    if (!q.trim() || options.length < 2) return;
    await createClient().from("plan_polls").insert({ plan_id: planId, question: q.trim().slice(0, 200), options });
    setQ("");
    setOpts(["", ""]);
    setAsking(false);
    router.refresh();
  }
  async function choose(p: Poll, i: number) {
    setMine((m) => ({ ...m, [p.id]: i }));
    await createClient().from("plan_poll_votes").upsert({ poll_id: p.id, plan_id: planId, choice: i }, { onConflict: "poll_id,user_id" });
    router.refresh();
  }

  return (
    <div className="mt-6">
      <div className="flex items-baseline justify-between">
        <h3 className="font-serif text-xl">Decide together</h3>
        {canEdit && !asking && (
          <button type="button" onClick={() => setAsking(true)} className="text-xs font-semibold text-accent">
            + Ask the group
          </button>
        )}
      </div>
      <AnimatePresence>
        {asking && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
            className="overflow-hidden"
          >
            <div className="card mt-3 space-y-2 p-4">
              <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} placeholder="Where do we stay? Which day for the boat?" className="field" aria-label="Your question" autoFocus />
              {opts.map((o, i) => (
                <input key={i} value={o} onChange={(e) => setOpts((l) => l.map((x, j) => (j === i ? e.target.value : x)))} maxLength={80} placeholder={`Option ${i + 1}`} className="field !py-2 text-sm" aria-label={`Option ${i + 1}`} />
              ))}
              <div className="flex items-center gap-3 pt-1">
                {opts.length < 6 && (
                  <button type="button" onClick={() => setOpts((l) => [...l, ""])} className="text-xs font-semibold text-muted hover:text-ink">
                    + Another option
                  </button>
                )}
                <button type="button" onClick={() => setAsking(false)} className="ml-auto text-xs text-muted">
                  Cancel
                </button>
                <button type="submit" className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white">
                  Ask
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      {polls.length === 0 && !asking && <p className="mt-2 text-sm text-muted">Ask a question and everyone votes: where to stay, which day for the boat.</p>}
      <div className="mt-3 space-y-3">
        {polls.map((p) => {
          // Everyone else's votes as saved, and yours as just tapped.
          const counts = p.options.map((_, i) => p.votes.filter((v) => v.user_id !== me && v.choice === i).length + (mine[p.id] === i ? 1 : 0));
          const total = counts.reduce((a, b) => a + b, 0);
          const voted = mine[p.id] !== undefined;
          return (
            <div key={p.id} className="rounded-3xl bg-gradient-to-br from-[#2b0b2e] to-[#4a1240] p-5 text-white shadow-lg">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                <Sparkles size={12} aria-hidden /> {people.get(p.by)?.display_name.split(" ")[0] ?? "Someone"} asks
              </p>
              <p className="mt-1.5 font-serif text-2xl leading-tight">{p.question}</p>
              <ul className="mt-4 space-y-2">
                {p.options.map((o, i) => {
                  const pct = total ? Math.round((counts[i] / total) * 100) : 0;
                  const who = p.votes.filter((v) => v.choice === i && v.user_id !== me).map((v) => people.get(v.user_id)).filter((x): x is Face => !!x);
                  if (mine[p.id] === i && people.get(me)) who.push(people.get(me)!);
                  return (
                    <li key={i}>
                      <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={!canEdit} onClick={() => choose(p, i)} className={cn("relative w-full overflow-hidden rounded-2xl border px-3.5 py-3 text-left text-sm", mine[p.id] === i ? "border-white" : "border-white/20")}>
                        <motion.span className="absolute inset-y-0 left-0 bg-white/15" initial={false} animate={{ width: voted ? `${pct}%` : "0%" }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                        <span className="relative flex items-center gap-2">
                          <span className="flex-1 font-medium">{o}</span>
                          {voted && <span className="text-xs font-semibold">{pct}%</span>}
                          <span className="flex">
                            {who.map((v) => (
                              <motion.span key={v.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="-ml-1">
                                <Avatar p={v} size={18} className="ring-[#2b0b2e]" />
                              </motion.span>
                            ))}
                          </span>
                        </span>
                      </motion.button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-white/60">{voted ? "Voted. Tap another to change." : "Tap to vote."}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Chat({ planId, messages, people, me, canEdit, solo }: { planId: string; messages: Message[]; people: Map<string, Face>; me: string; canEdit: boolean; solo: boolean }) {
  const router = useRouter();
  const [list, setList] = useState(messages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => setList(messages), [messages]);

  async function send() {
    const t = body.trim();
    if (!t) return;
    setBusy(true);
    const temp = { id: `temp-${Date.now()}`, user_id: me, body: t, created_at: new Date().toISOString() };
    setList((l) => [...l, temp]);
    setBody("");
    await createClient().from("plan_messages").insert({ plan_id: planId, body: t.slice(0, 1000) });
    setBusy(false);
    router.refresh();
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  if (solo && list.length === 0) return null;
  return (
    <div className="mt-8">
      <h3 className="flex items-center gap-2 font-serif text-xl">
        <MessageCircle size={18} className="text-accent" aria-hidden /> Chat
      </h3>
      <div className="mt-3 max-h-96 space-y-2 overflow-y-auto">
        {list.length === 0 && <p className="text-sm text-muted">Say hello to everyone planning.</p>}
        <AnimatePresence initial={false}>
          {list.map((m) => {
            const own = m.user_id === me;
            const p = people.get(m.user_id);
            return (
              <motion.div key={m.id} layout initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring} className={cn("flex items-end gap-2", own && "flex-row-reverse")}>
                {!own && p && <Avatar p={p} size={24} />}
                <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-snug", own ? "rounded-br-md bg-accent text-white" : "rounded-bl-md bg-raised")}>
                  {!own && p && <span className="block text-[11px] font-semibold text-muted">{p.display_name.split(" ")[0]}</span>}
                  <span className="whitespace-pre-line break-words">{m.body}</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div ref={end} />
      </div>
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="mt-3 flex items-center gap-2"
        >
          <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Write to the group…" className="field flex-1 !rounded-full" aria-label="Write to the group" />
          <motion.button type="submit" whileTap={{ scale: 0.9 }} disabled={busy || !body.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-40">
            <Send size={16} />
          </motion.button>
        </form>
      )}
    </div>
  );
}
