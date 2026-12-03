"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Link2, Loader2, Search, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_LABEL, type NewPlace, type PlanPlace } from "@/lib/plans/core";
import type { PlaceHit } from "@/lib/plans/placeSearch";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";
import { addPlaces } from "./AddToPlan";
import { GoogleMapsPin, GoogleSheet } from "./GoogleSheet";

/** Opens the place in Google Maps: its own link if it came with one, otherwise a search for it there. */
function mapsLink(p: PlanPlace, countryName: string): string {
  if (p.url) return p.url;
  const where = p.lat !== null && p.lng !== null ? `${p.name} ${p.lat},${p.lng}` : [p.name, p.address || countryName].join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`;
}

const looksLikeLink = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

function sourceLine(p: PlanPlace): string {
  const from = p.source === "you" ? "" : p.source_label || (p.source === "google" ? "Google Maps" : p.source === "link" ? "Google Maps" : "");
  return [p.address.split(",").slice(0, 2).join(",").trim(), from].filter(Boolean).join(" · ") || CATEGORY_LABEL[p.category];
}

/** The trip's own list: tick off, remove, add by search or a Google Maps link, or bring Google Maps lists in. */
export function PlanList({ planId, countryCode, countryName, places, openGoogle, googleResult }: { planId: string; countryCode: string; countryName: string; places: PlanPlace[]; openGoogle?: boolean; googleResult?: string }) {
  const router = useRouter();
  const [items, setItems] = useState(places);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [google, setGoogle] = useState(!!openGoogle);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => setItems(places), [places]);

  // Search as they type (a link is read when they tap Add instead).
  useEffect(() => {
    clearTimeout(timer.current);
    const t = q.trim();
    if (t.length < 2 || looksLikeLink(t)) {
      setHits([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setSearching(true);
      const r = await fetch(`/api/plans/search?country=${countryCode}&q=${encodeURIComponent(t)}`).then((x) => x.json()).catch(() => ({ places: [] }));
      setHits(r.places ?? []);
      setSearching(false);
    }, 350);
    return () => clearTimeout(timer.current);
  }, [q, countryCode]);

  async function add(p: NewPlace) {
    const n = await addPlaces(planId, [p]);
    setQ("");
    setHits([]);
    setNote(n ? null : `${p.name} is already on your list.`);
    router.refresh();
  }

  async function addLink() {
    setSearching(true);
    const r = await fetch(`/api/plans/link?url=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => ({}));
    setSearching(false);
    if (!r.place) {
      setNote("That link doesn't show a place. Open the place in Google Maps, tap Share, and copy the link.");
      return;
    }
    await add({ name: r.place.name, category: r.place.category, lat: r.place.lat, lng: r.place.lng, url: r.place.url, source: "link", source_label: "Google Maps" });
  }

  async function toggle(p: PlanPlace) {
    setItems((list) => list.map((x) => (x.id === p.id ? { ...x, done: !x.done } : x)));
    await createClient().from("trip_plan_places").update({ done: !p.done }).eq("id", p.id);
  }

  async function remove(p: PlanPlace) {
    setItems((list) => list.filter((x) => x.id !== p.id));
    await createClient().from("trip_plan_places").delete().eq("id", p.id);
    router.refresh();
  }

  return (
    <section className="mt-8" aria-labelledby="list-h">
      <div className="flex items-baseline justify-between">
        <h2 id="list-h" className="font-serif text-2xl">
          Your list
        </h2>
        {items.length > 0 && (
          <span className="text-xs text-muted">
            {items.filter((p) => p.done).length} of {items.length} done
          </span>
        )}
      </div>

      {/* Add: search, or a Google Maps link */}
      <div className="relative mt-3">
        {looksLikeLink(q) ? <Link2 size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden /> : <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />}
        <input
          className="field pl-10 pr-10"
          placeholder={`Add a café, sight, beach in ${countryName}…`}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setNote(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && looksLikeLink(q)) {
              e.preventDefault();
              void addLink();
            }
          }}
          aria-label="Add a place"
          autoComplete="off"
        />
        {searching && <Loader2 size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-muted" aria-hidden />}
        {(hits.length > 0 || looksLikeLink(q) || (q.trim().length > 1 && !searching)) && q.trim() && (
          <ul className="card absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto shadow-lg">
            {looksLikeLink(q) ? (
              <li>
                <button type="button" onClick={addLink} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-raised">
                  <GoogleMapsPin size={20} /> Add the place from this link
                </button>
              </li>
            ) : (
              <>
                {hits.map((h) => (
                  <li key={`${h.name}-${h.lat}`}>
                    <button
                      type="button"
                      onClick={() => add({ name: h.name, category: h.category, address: h.address, lat: h.lat, lng: h.lng, source: "you" })}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-raised"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <CategoryIcon category={h.category} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{h.name}</span>
                        <span className="block truncate text-xs text-muted">{h.address}</span>
                      </span>
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" onClick={() => add({ name: q.trim(), category: "place", source: "you" })} className="w-full px-4 py-3 text-left text-sm text-muted hover:bg-raised">
                    Add &ldquo;{q.trim()}&rdquo; as it is
                  </button>
                </li>
              </>
            )}
          </ul>
        )}
      </div>
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}

      {items.length > 0 && (
        <ul className="card mt-3 divide-y divide-line">
          {items.map((p) => (
            <li key={p.id} className="group flex items-center gap-3 px-3.5 py-2.5">
              <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", p.done ? "bg-raised text-muted" : "bg-accent-soft text-accent")}>
                <CategoryIcon category={p.category} />
              </span>
              <span className="min-w-0 flex-1">
                <a href={mapsLink(p, countryName)} target="_blank" rel="noopener noreferrer" className={cn("block truncate text-sm font-semibold hover:text-accent", p.done && "text-muted line-through")}>
                  {p.name}
                </a>
                <span className="block truncate text-xs text-muted">{sourceLine(p)}</span>
              </span>
              <button type="button" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="rounded-full p-1.5 text-muted/60 hover:text-ink">
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={() => toggle(p)}
                aria-pressed={p.done}
                aria-label={p.done ? `${p.name}: not done` : `${p.name}: done`}
                className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition", p.done ? "border-accent bg-accent text-white" : "border-line")}
              >
                {p.done && (
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                    <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={() => setGoogle(true)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-left hover:border-accent">
        <GoogleMapsPin size={26} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Bring your Google Maps places</span>
          <span className="block text-xs text-muted">Your saved places in {countryName}, added to this list</span>
        </span>
        <ChevronRight size={16} className="text-muted" aria-hidden />
      </button>

      {google && <GoogleSheet planId={planId} countryName={countryName} result={googleResult} onClose={() => setGoogle(false)} onAdded={() => router.refresh()} />}
    </section>
  );
}
