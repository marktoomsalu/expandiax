"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MapPin, Search, X } from "lucide-react";
import type { PickedPlaceLite } from "@/lib/plans/core";
import { cn } from "@/lib/utils";
import { PlacePicker } from "./PlacePicker";

type Listed = { key: string; name: string; date: string; time: string | null; venue: string; city: string; countryCode: string | null; category: string; url: string | null; image: string | null };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const KINDS = [
  ["music", "Concert"],
  ["festival", "Festival"],
  ["sport", "Match or race"],
  ["arts", "Show"],
  ["conference", "Conference"],
  ["other", "Something else"],
] as const;

/** An event: one on sale, found by name, or your own (a wedding, a local race). */
export function EventForm() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Listed[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [chosen, setChosen] = useState<Listed | null>(null);
  const [own, setOwn] = useState({ title: "", date: "", time: "", category: "other" });
  const [venue, setVenue] = useState<PickedPlaceLite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    clearTimeout(timer.current);
    const t = q.trim();
    if (t.length < 2) {
      setResults(null);
      return;
    }
    timer.current = setTimeout(async () => {
      setSearching(true);
      const r = await fetch(`/api/places/events?q=${encodeURIComponent(t)}`)
        .then((x) => x.json())
        .catch(() => ({ events: [] }));
      setResults(r.events ?? []);
      setSearching(false);
    }, 350);
    return () => clearTimeout(timer.current);
  }, [q]);

  const ownValid = own.title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(own.date);

  async function plan(body: unknown) {
    setBusy(true);
    setError(null);
    const r = await fetch("/api/plans/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then((x) => x.json())
      .catch(() => ({}));
    if (!r.id) {
      setBusy(false);
      setError("That didn't save. Try again?");
      return;
    }
    router.replace(`/plans/${r.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="eyebrow" htmlFor="ev-q">
          Search what&rsquo;s on sale
        </label>
        <div className="relative mt-2">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input id="ev-q" className="field pl-10 pr-10" placeholder="An artist, a festival, a team…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoFocus />
          {searching && <Loader2 size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-muted" aria-hidden />}
        </div>
        {results && results.length > 0 && (
          <>
            <p className="eyebrow mt-4">On sale</p>
            <ul className="card mt-2 divide-y divide-line overflow-hidden">
              {results.map((e) => {
                const on = chosen?.key === e.key;
                return (
                  <li key={e.key}>
                    <button type="button" onClick={() => setChosen(on ? null : e)} aria-pressed={on} className={cn("flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-raised", on && "bg-accent-soft/60")}>
                      <span className="flex w-11 shrink-0 flex-col items-center rounded-md border border-line bg-surface py-1 leading-tight">
                        <span className="text-[10px] font-semibold uppercase text-accent">{MONTHS[Number(e.date.slice(5, 7)) - 1]}</span>
                        <span className="font-serif text-lg">{Number(e.date.slice(8, 10))}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{e.name}</span>
                        <span className="block truncate text-xs text-muted">
                          {[e.venue, e.city].filter(Boolean).join(", ")}
                          {e.date.slice(0, 4) !== today.slice(0, 4) && ` · ${e.date.slice(0, 4)}`}
                        </span>
                      </span>
                      {on && (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                          <Check size={13} aria-hidden />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {results && results.length === 0 && !searching && <p className="mt-3 text-sm text-muted">Nothing on sale by that name. Add it yourself below.</p>}
        {chosen && (
          <button type="button" disabled={busy} onClick={() => plan({ listing: chosen })} className="btn-accent mt-4 w-full">
            {busy ? "Planning…" : `Plan ${chosen.name}`}
          </button>
        )}
      </div>

      {!chosen && (
        <div className="rounded-2xl border border-dashed border-line p-4">
          <p className="text-sm font-semibold">Not on the list?</p>
          <p className="mt-0.5 text-xs text-muted">A friend&rsquo;s wedding, a local festival, a race. Add it yourself. Only you see it.</p>
          <div className="mt-3 space-y-2.5">
            <input className="field" placeholder="What is it?" value={own.title} maxLength={200} onChange={(e) => setOwn({ ...own, title: e.target.value })} aria-label="What is it?" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" className="field" value={own.date} min={today} onChange={(e) => setOwn({ ...own, date: e.target.value })} aria-label="Date" />
              <input type="time" className="field" value={own.time} onChange={(e) => setOwn({ ...own, time: e.target.value })} aria-label="Starts at (optional)" />
            </div>
            <select className="field" value={own.category} onChange={(e) => setOwn({ ...own, category: e.target.value })} aria-label="What kind of event">
              {KINDS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            {venue ? (
              <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm">
                <MapPin size={15} className="shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{venue.name}</span>
                  <span className="block truncate text-xs text-muted">{venue.address}</span>
                </span>
                <button type="button" onClick={() => setVenue(null)} aria-label="Change the place" className="rounded-full p-1 text-muted hover:text-ink">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <PlacePicker mode="stop" onPick={setVenue} placeholder="Where? (on Google Maps)" />
            )}
          </div>
          <button type="button" disabled={!ownValid || busy} onClick={() => plan({ custom: { ...own, time: own.time || null, venue } })} className="btn-accent mt-4 w-full">
            {busy ? "Planning…" : "Plan it"}
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}
