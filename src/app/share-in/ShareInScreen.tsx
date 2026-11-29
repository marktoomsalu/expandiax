"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, X } from "lucide-react";
import { COUNTRIES, countryByCode } from "@/lib/countries";
import { eventTypeMeta } from "@/lib/events";
import { formatDate, formatVisitRange } from "@/lib/utils";
import { loadShapes, makeLocator } from "@/lib/countryLocator";
import { canShareIn, ShareIn, type SharedIn } from "@/lib/shareIn";
import { tapLight, tapSuccess } from "@/lib/haptics";
import type { EventType } from "@/lib/types";

// "Add to ExpandiaX" on Android: what was shared from the gallery, which trip
// or event it's from (guessed from the days the photos were taken, like the
// iPhone's share sheet), and Add. Sending starts at once, while they choose.

type Trip = { visitId: string; code: string; name: string; from: string | null; to: string | null; year: number; precision: "year" | "month" | "day"; kind: string; places: string[]; photos: number; videos: number };
type Ev = { eventId: string; title: string; date: string; endDate: string | null; type: string; venue: string | null; city: string | null; code: string | null; photos: number; videos: number };
type Item = SharedIn & { thumb?: string; path?: string; url?: string; state: "waiting" | "sent" | "failed" | "too-big" };
type Choice = { trip: string } | { event: string } | { newTrip: true };
type Phase = "loading" | "nothing" | "signed-out" | "choosing" | "sending" | "done" | "failed";

const DAY = 86_400_000;
const shift = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10);

/** The day it was taken, there: the photo's own day, or its time moved by where it was. */
function dayOf(i: SharedIn): string | null {
  if (i.d) return i.d;
  if (!i.t) return null;
  const ms = Date.parse(i.t);
  if (Number.isNaN(ms)) return null;
  const offset = i.ln !== undefined ? i.ln * 240_000 : -new Date(ms).getTimezoneOffset() * 60_000;
  return new Date(ms + offset).toISOString().slice(0, 10);
}

/** Most of them on one trip's days (a day's grace either side). */
function bestTrip(trips: Trip[], days: string[]): Trip | null {
  if (!days.length) return null;
  let top: [Trip, number] | null = null;
  for (const t of trips) {
    if (!t.from || !t.to || t.precision === "year" || t.kind === "lived") continue;
    const lo = shift(t.from, -1), hi = shift(t.to, 1);
    const n = days.filter((d) => d >= lo && d <= hi).length;
    if (n > 0 && n > (top?.[1] ?? 0)) top = [t, n];
  }
  return top && top[1] * 2 >= days.length ? top[0] : null;
}

/** Most of them at one event: its day(s), or the night after (a show past midnight). */
function bestEvent(events: Ev[], days: string[]): Ev | null {
  if (!days.length) return null;
  let top: [Ev, number] | null = null;
  for (const e of events) {
    const hi = shift(e.endDate ?? e.date, 1);
    const n = days.filter((d) => d >= e.date && d <= hi).length;
    if (n > 0 && n > (top?.[1] ?? 0)) top = [e, n];
  }
  return top && top[1] * 2 >= days.length ? top[0] : null;
}

/** A stay they lived that most of these days fall in (in that country, when it's known). */
function bestLived(trips: Trip[], days: string[], code: string | null): Trip | null {
  if (!days.length) return null;
  const today = new Date().toISOString().slice(0, 10);
  let top: [Trip, number] | null = null;
  for (const t of trips) {
    if (t.kind !== "lived" || !t.from || (code && t.code !== code)) continue;
    const n = days.filter((d) => d >= t.from! && d <= (t.to ?? today)).length;
    if (n > 0 && n > (top?.[1] ?? 0)) top = [t, n];
  }
  return top && top[1] * 2 >= days.length ? top[0] : null;
}

const flag = (code: string | null | undefined) => (code && countryByCode(code)?.flag) || "🌍";
const tripDates = (t: Trip) => formatVisitRange({ year: t.year, visited_from: t.from, visited_to: t.kind === "lived" ? t.to : t.to, date_precision: t.precision });
const eventDates = (e: Ev) => (e.endDate && e.endDate !== e.date ? `${formatDate(e.date)} – ${formatDate(e.endDate)}` : formatDate(e.date));

export function ShareInScreen() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [items, setItems] = useState<Item[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [caps, setCaps] = useState({ photos: 15, videos: 8 });
  const [choice, setChoice] = useState<Choice | null>(null);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [newFrom, setNewFrom] = useState("");
  const [newTo, setNewTo] = useState("");
  const [tab, setTab] = useState<"trips" | "events">("trips");
  const [result, setResult] = useState<{ title: string; href: string; left: number } | null>(null);
  const [error, setError] = useState("");
  const sending = useRef<Promise<void> | null>(null);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;

  const days = useMemo(() => items.map(dayOf).filter((d): d is string => !!d).sort(), [items]);
  const best = useMemo(() => bestTrip(trips, days), [trips, days]);
  const bestEv = useMemo(() => bestEvent(events, days), [events, days]);
  const lived = useMemo(() => bestLived(trips, days, newCode), [trips, days, newCode]);
  const photoCount = items.filter((i) => i.kind === "image").length;
  const videoCount = items.length - photoCount;

  const update = (id: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  /** Sending starts now, three at a time, while they choose. */
  const sendAll = useCallback(async (list: Item[]) => {
    const res = await fetch("/api/share/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kinds: list.map((i) => i.kind) }) });
    if (!res.ok) {
      setItems((l) => l.map((i) => ({ ...i, state: "failed" })));
      return;
    }
    const { items: targets } = (await res.json()) as { items: { kind: string; path: string; url: string }[] };
    const ready = list.map((i, n) => ({ ...i, path: targets[n]?.path, url: targets[n]?.url }));
    setItems((l) => l.map((i) => ready.find((r) => r.id === i.id) ?? i));
    let next = 0;
    const worker = async () => {
      while (next < ready.length) {
        const i = ready[next++];
        if (!i.url) continue;
        try {
          await ShareIn.upload({ id: i.id, url: i.url });
          update(i.id, { state: "sent" });
        } catch (e) {
          update(i.id, { state: String((e as Error)?.message ?? "").includes("too-big") ? "too-big" : "failed" });
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }, []);

  const start = useCallback(async () => {
    setPhase("loading");
    setChoice(null);
    const { items: shared } = await ShareIn.pending().catch(() => ({ items: [] as SharedIn[] }));
    if (!shared.length) return setPhase("nothing");
    const res = await fetch("/api/share/trips");
    if (res.status === 401) return setPhase("signed-out");
    if (!res.ok) {
      setError("Couldn't reach ExpandiaX. Check the connection and try again.");
      return setPhase("failed");
    }
    const data = (await res.json()) as { trips: Trip[]; events?: Ev[]; caps: { photos: number; videos: number } };
    const list: Item[] = shared.map((s) => ({ ...s, state: "waiting" }));
    setTrips(data.trips);
    setEvents(data.events ?? []);
    setCaps(data.caps);
    setItems(list);
    const ds = list.map(dayOf).filter((d): d is string => !!d).sort();
    setNewFrom(ds[0] ?? new Date().toISOString().slice(0, 10));
    setNewTo(ds.at(-1) ?? ds[0] ?? new Date().toISOString().slice(0, 10));
    // Where they were: the country of the first photo with a place.
    const spot = list.find((i) => i.la !== undefined && i.ln !== undefined);
    let code: string | null = null;
    if (spot) {
      code = await loadShapes()
        .then((shapes) => makeLocator(shapes)(spot.la!, spot.ln!))
        .catch(() => null);
      setNewCode(code);
    }
    const ev = bestEvent(data.events ?? [], ds);
    let trip = bestTrip(data.trips, ds);
    // No trip on those days, but one saved with only a year or month there: that one.
    if (!trip && code) {
      const year = Number(ds[0]?.slice(0, 4));
      trip = data.trips.find((t) => t.code === code && t.precision !== "day" && t.kind !== "lived" && t.year === year) ?? null;
    }
    const stay = bestLived(data.trips, ds, code);
    setChoice(ev ? { event: ev.eventId } : trip ? { trip: trip.visitId } : stay ? { trip: stay.visitId } : code ? { newTrip: true } : null);
    setPhase("choosing");
    sending.current = sendAll(list);
    const { images } = await ShareIn.images({ ids: list.map((i) => i.id), size: 240 }).catch(() => ({ images: {} as Record<string, string> }));
    setItems((l) => l.map((i) => (images[i.id] ? { ...i, thumb: `data:image/jpeg;base64,${images[i.id]}` } : i)));
  }, [sendAll]);

  useEffect(() => {
    if (!canShareIn()) {
      router.replace("/feed");
      return;
    }
    void start();
    // More shared while this screen is open: start over with those.
    const again = () => void start();
    window.addEventListener("expandiax:shared-in", again);
    return () => window.removeEventListener("expandiax:shared-in", again);
  }, [router, start]);

  const chosenTrip = choice && "trip" in choice ? trips.find((t) => t.visitId === choice.trip) : undefined;
  const chosenEvent = choice && "event" in choice ? events.find((e) => e.eventId === choice.event) : undefined;
  const canAdd = !!choice && (!("newTrip" in choice) || (!!newCode && !!newFrom && !!newTo));

  /** "11 of 13 photos fit on this trip": said before, not after. */
  const roomNote = (() => {
    const holder = chosenEvent ?? chosenTrip;
    if (!holder) {
      const over = Math.max(0, photoCount - caps.photos) + Math.max(0, videoCount - caps.videos);
      return over > 0 ? `A trip or event holds ${caps.photos} photos and ${caps.videos} videos: the first ones are kept.` : null;
    }
    const photosRoom = Math.max(0, caps.photos - holder.photos), videosRoom = Math.max(0, caps.videos - holder.videos);
    if (photoCount <= photosRoom && videoCount <= videosRoom) return null;
    const what = chosenEvent ? "event" : "trip";
    if (photosRoom === 0 && videosRoom === 0) return `This ${what} is full (${caps.photos} photos, ${caps.videos} videos).`;
    return `Room for ${photosRoom} more ${photosRoom === 1 ? "photo" : "photos"} and ${videosRoom} more ${videosRoom === 1 ? "video" : "videos"} on this ${what}: the first ones are kept.`;
  })();

  async function add() {
    if (!canAdd || !choice) return;
    tapLight();
    setPhase("sending");
    await sending.current;
    const sent = itemsRef.current.filter((i) => i.state === "sent" && i.path);
    if (!sent.length) {
      setError("Those didn't upload. Check the connection and try again.");
      return setPhase("failed");
    }
    const body: Record<string, unknown> = { items: sent.map((i) => ({ path: i.path, kind: i.kind, takenAt: i.t ?? null })) };
    let title = "your trip";
    if ("trip" in choice) {
      body.visitId = choice.trip;
      title = chosenTrip?.name ?? title;
    } else if ("event" in choice) {
      body.eventId = choice.event;
      title = chosenEvent?.title ?? "your event";
    } else {
      const [from, to] = newFrom <= newTo ? [newFrom, newTo] : [newTo, newFrom];
      body.newTrip = { code: newCode, from, to };
      title = countryByCode(newCode ?? "")?.name ?? "your new trip";
    }
    const res = await fetch("/api/share/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) {
      setError("That didn't save. Try again?");
      return setPhase("failed");
    }
    const r = (await res.json()) as { visitId?: string; eventId?: string; code?: string; skipped?: number };
    const href = r.eventId ? `/events/${r.eventId}` : r.visitId && r.code ? `/my-world/${r.code.toLowerCase()}/visits/${r.visitId}` : "/my-world";
    setResult({ title, href, left: (r.skipped ?? 0) + (itemsRef.current.length - sent.length) });
    tapSuccess();
    setPhase("done");
    void ShareIn.clear().catch(() => {});
  }

  function cancel() {
    tapLight();
    const paths = itemsRef.current.map((i) => i.path).filter((p): p is string => !!p);
    if (paths.length) void fetch("/api/share/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths }) }).catch(() => {});
    void ShareIn.clear().catch(() => {});
    void ShareIn.back().catch(() => {});
    router.replace("/feed");
  }

  /* ---------------- screens ---------------- */

  const shell = "mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))]";

  if (phase === "loading")
    return (
      <div className={`${shell} items-center justify-center text-muted`}>
        <Loader2 className="animate-spin" size={26} aria-hidden />
        <p className="mt-3 text-sm">Getting your photos ready</p>
      </div>
    );

  if (phase === "nothing" || phase === "signed-out" || phase === "failed")
    return (
      <div className={`${shell} items-center justify-center text-center`}>
        <h1 className="font-serif text-3xl">{phase === "signed-out" ? "Sign in to ExpandiaX first" : phase === "nothing" ? "Nothing to add" : "That didn't work"}</h1>
        <p className="mt-3 max-w-xs text-muted">
          {phase === "signed-out"
            ? "Sign in once. After that, photos you share go straight to your trips."
            : phase === "nothing"
              ? "Share photos or videos from your gallery to ExpandiaX, and they'll land here."
              : error}
        </p>
        {phase === "signed-out" ? (
          <Link href="/sign-in?next=/share-in" className="btn-accent mt-6 w-full max-w-xs py-3.5">
            Sign in
          </Link>
        ) : phase === "failed" ? (
          <button type="button" onClick={() => void start()} className="btn-accent mt-6 w-full max-w-xs py-3.5">
            Try again
          </button>
        ) : (
          <Link href="/feed" className="btn-accent mt-6 w-full max-w-xs py-3.5">
            OK
          </Link>
        )}
      </div>
    );

  if (phase === "done" && result)
    return (
      <div className={`${shell} items-center justify-center text-center`}>
        <span className="gradient-travel flex h-16 w-16 items-center justify-center rounded-full text-white shadow-[0_0_40px_rgba(250,81,162,0.45)]">
          <Check size={30} aria-hidden />
        </span>
        <h1 className="mt-5 font-serif text-3xl">
          Added to <span className="italic text-accent">{result.title}</span>.
        </h1>
        {result.left > 0 && <p className="mt-2 text-sm text-muted">{result.left} didn&apos;t fit or didn&apos;t upload.</p>}
        <Link href={result.href} className="btn-accent mt-7 w-full max-w-xs py-3.5">
          Open it
        </Link>
        <button type="button" onClick={() => void ShareIn.back().catch(() => {})} className="mt-3 w-full max-w-xs rounded-full py-3 text-muted">
          Back to my gallery
        </button>
      </div>
    );

  const sentCount = items.filter((i) => i.state === "sent").length;
  const summary = [
    photoCount ? `${photoCount} ${photoCount === 1 ? "photo" : "photos"}` : null,
    videoCount ? `${videoCount} ${videoCount === 1 ? "video" : "videos"}` : null,
    days.length ? (days[0] === days.at(-1) ? formatDate(days[0]) : `${formatDate(days[0])} – ${formatDate(days.at(-1)!)}`) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const isOn = (c: Choice) => JSON.stringify(c) === JSON.stringify(choice);
  const suggested = [bestEv && { event: bestEv.eventId }, best && { trip: best.visitId }, lived && lived.visitId !== best?.visitId && { trip: lived.visitId }].filter(Boolean) as Choice[];

  const card = (on: boolean) =>
    `flex w-full items-center gap-3 rounded-[22px] border bg-surface p-3 text-left transition-shadow ${on ? "border-accent shadow-[0_8px_28px_-8px_rgba(250,81,162,0.45)]" : "border-line"}`;
  const radio = (on: boolean) => (
    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-accent" : "border-line"}`}>{on && <span className="gradient-travel h-3.5 w-3.5 rounded-full" />}</span>
  );
  const tripCard = (t: Trip) => {
    const c = { trip: t.visitId };
    return (
      <button key={t.visitId} type="button" onClick={() => setChoice(c)} className={card(isOn(c))} aria-pressed={isOn(c)}>
        <span className="gradient-travel flex h-[70px] w-[58px] shrink-0 items-center justify-center rounded-[14px] text-3xl">{flag(t.code)}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-xl leading-tight">{t.name}</span>
          <span className="block text-sm">{tripDates(t)}</span>
          {t.places.length > 0 && <span className="block truncate text-xs text-muted">{t.places.join(" · ")}</span>}
        </span>
        {radio(isOn(c))}
      </button>
    );
  };
  const eventCard = (e: Ev) => {
    const c = { event: e.eventId };
    const Icon = eventTypeMeta(e.type as EventType).icon;
    return (
      <button key={e.eventId} type="button" onClick={() => setChoice(c)} className={card(isOn(c))} aria-pressed={isOn(c)}>
        <span className="flex h-[70px] w-[58px] shrink-0 items-center justify-center rounded-[14px] bg-[#2b0b2e] text-[#ff8cc6]">
          <Icon size={24} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-serif text-xl leading-tight">{e.title}</span>
          <span className="block text-sm">{eventDates(e)}</span>
          {(e.venue || e.city) && <span className="block truncate text-xs text-muted">{[e.venue, e.city].filter(Boolean).join(", ")}</span>}
        </span>
        {radio(isOn(c))}
      </button>
    );
  };
  const newOn = !!choice && "newTrip" in choice;
  const label = (text: string) => <p className="mb-2 mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">{text}</p>;
  const library = tab === "trips" ? [...trips].filter((t) => t.kind !== "lived").sort((a, b) => (b.to ?? b.from ?? String(b.year)).localeCompare(a.to ?? a.from ?? String(a.year))) : [...events].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col">
      <div className="flex items-center justify-between px-5 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button type="button" onClick={cancel} className="flex h-10 w-10 items-center justify-center rounded-full bg-raised text-muted" aria-label="Cancel">
          <X size={18} />
        </button>
        <p className="font-serif text-lg">
          <span className="text-[#fb7822]">Expandia</span>
          <span className="font-semibold text-accent">X</span>
        </p>
        <span className="w-10" />
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {/* what came in */}
        <div className="flex items-center gap-3.5 px-1 pt-3">
          <div className="relative h-[70px] w-[88px] shrink-0">
            {items.slice(0, 3).map((i, n) => (
              <span
                key={i.id}
                className="absolute left-4 top-1 h-14 w-14 overflow-hidden rounded-xl border-[2.5px] border-white bg-raised shadow-md"
                style={{ transform: `translate(${n === 0 ? 0 : n === 1 ? 16 : -14}px, ${n === 0 ? 0 : 6}px) rotate(${n === 0 ? -2 : n === 1 ? 9 : -10}deg)`, zIndex: 3 - n }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.thumb && <img src={i.thumb} alt="" className="h-full w-full object-cover" />}
              </span>
            ))}
          </div>
          <div className="min-w-0">
            <p className="font-serif text-[26px] leading-tight">
              {items.length} {items.length === 1 ? "memory" : "memories"}
            </p>
            <p className="text-sm text-muted">{summary}</p>
          </div>
        </div>

        {suggested.length > 0 && label("They're from")}
        <div className="space-y-2.5">
          {suggested.map((c) => ("event" in c ? eventCard(events.find((e) => e.eventId === c.event)!) : tripCard(trips.find((t) => t.visitId === (c as { trip: string }).trip)!)))}
        </div>

        {label(suggested.length ? "Or" : "Add to")}
        <button type="button" onClick={() => setChoice({ newTrip: true })} className={card(newOn)} aria-pressed={newOn}>
          <span className="flex h-[70px] w-[58px] shrink-0 items-center justify-center rounded-[14px] border-2 border-dashed border-line text-muted">
            <Plus size={24} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">A new trip</span>
            <span className="block text-sm text-muted">{newCode ? `${flag(newCode)} ${countryByCode(newCode)?.name}` : "Choose the country"}</span>
          </span>
          {radio(newOn)}
        </button>
        {newOn && (
          <div className="mt-2.5 space-y-2.5 rounded-[22px] border border-line bg-surface p-3.5">
            <label className="block text-sm">
              <span className="text-muted">Country</span>
              <select value={newCode ?? ""} onChange={(e) => setNewCode(e.target.value || null)} className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2.5">
                <option value="">Choose the country</option>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-sm">
                <span className="text-muted">From</span>
                <input type="date" value={newFrom} onChange={(e) => setNewFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2.5" />
              </label>
              <label className="block text-sm">
                <span className="text-muted">To</span>
                <input type="date" value={newTo} onChange={(e) => setNewTo(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2.5" />
              </label>
            </div>
          </div>
        )}

        {/* everything else they have */}
        {(trips.length > 0 || events.length > 0) && (
          <>
            <div className="mt-6 flex gap-2">
              {(["trips", "events"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-full border px-4 py-1.5 text-sm ${tab === t ? "border-accent bg-accent text-white" : "border-line bg-surface text-muted"}`}
                >
                  {t === "trips" ? "Trips" : "Events"}
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-2.5">
              {library.length === 0 && <p className="py-4 text-center text-sm text-muted">No {tab} yet.</p>}
              {library.slice(0, 60).map((x) => ("visitId" in x ? tripCard(x) : eventCard(x)))}
            </div>
          </>
        )}
      </div>

      <div className="border-t border-line bg-canvas px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        {roomNote && <p className="mb-2 text-center text-xs text-muted">{roomNote}</p>}
        <button type="button" disabled={!canAdd || phase === "sending"} onClick={() => void add()} className="btn-accent flex w-full items-center justify-center gap-2 py-4 text-lg disabled:opacity-50">
          {phase === "sending" ? (
            <>
              <Loader2 className="animate-spin" size={18} aria-hidden /> Adding… {sentCount}/{items.length}
            </>
          ) : (
            "Add"
          )}
        </button>
      </div>
    </div>
  );
}
