"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_LABEL, mapsPlaceUrl, type NewPlace, type PickedPlaceLite, type PlanPlace } from "@/lib/plans/core";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";
import { addPlaces } from "./AddToPlan";
import { GoogleMapsPin, GoogleSheet } from "./GoogleSheet";
import { PlacePicker } from "./PlacePicker";

/** Opens the place in Google Maps: its own place or link if it has one, otherwise a search for it there. */
function mapsLink(p: PlanPlace, countryName: string): string {
  if (p.google_place_id) return mapsPlaceUrl(p.name, p.google_place_id);
  if (p.url) return p.url;
  const where = p.lat !== null && p.lng !== null ? `${p.name} ${p.lat},${p.lng}` : [p.name, p.address || countryName].join(", ");
  return mapsPlaceUrl(where);
}

function sourceLine(p: PlanPlace): string {
  const from = p.source === "you" ? "" : p.source_label || (p.source === "google" || p.source === "link" ? "Google Maps" : "");
  return [p.address.split(",").slice(0, 2).join(",").trim(), from].filter(Boolean).join(" · ") || CATEGORY_LABEL[p.category];
}

/**
 * The plan's own list: tick off, remove, add from Google Maps (search
 * near the trip or the venue, or a pasted link), or bring Google Maps
 * lists in.
 */
export function PlanList({
  planId,
  countries,
  near,
  areaName,
  countryName,
  places,
  google = true,
  openGoogle,
  googleResult,
  title = "Your list",
}: {
  planId: string;
  countries: string[];
  near: { lat: number; lng: number } | null;
  areaName: string;
  countryName: string;
  places: PlanPlace[];
  google?: boolean;
  openGoogle?: boolean;
  googleResult?: string;
  title?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(places);
  const [note, setNote] = useState<string | null>(null);
  const [sheet, setSheet] = useState(!!openGoogle);

  useEffect(() => setItems(places), [places]);

  async function add(p: NewPlace) {
    const n = await addPlaces(planId, [p]);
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
          {title}
        </h2>
        {items.length > 0 && (
          <span className="text-xs text-muted">
            {items.filter((p) => p.done).length} of {items.length} done
          </span>
        )}
      </div>

      <div className="mt-3">
        <PlacePicker mode="place" countries={countries} near={near} onPick={fromPick} onLink={addLink} onPlain={(t) => add({ name: t, category: "place", source: "you" })} placeholder={`Add a café, sight or beach near ${areaName}…`} />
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

      {google && countries[0] && (
        <button type="button" onClick={() => setSheet(true)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-left hover:border-accent">
          <GoogleMapsPin size={26} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Bring your Google Maps places</span>
            <span className="block text-xs text-muted">Your saved places in {countryName}, added to this list</span>
          </span>
          <ChevronRight size={16} className="text-muted" aria-hidden />
        </button>
      )}

      {sheet && countries[0] && <GoogleSheet planId={planId} countryName={countryName} result={googleResult} onClose={() => setSheet(false)} onAdded={() => router.refresh()} />}
    </section>
  );
}
