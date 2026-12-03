"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { countryByCode } from "@/lib/countries";
import type { PickedPlaceLite, Stop } from "@/lib/plans/core";
import { cn } from "@/lib/utils";
import { PlacePicker } from "./PlacePicker";

type Plan = { id: string; country_code: string | null; stops: Stop[]; places: string; start_date: string; end_date: string };

const stopOf = (p: PickedPlaceLite): Stop => ({ name: p.name.slice(0, 120), place_id: p.placeId, lat: p.lat, lng: p.lng, country_code: p.countryCode, scale: p.scale });

/** A plan made before stops existed: its country, then its towns. */
function stopsOf(plan?: Plan, initialCountry?: string | null): Stop[] {
  if (plan?.stops?.length) return plan.stops;
  const code = plan?.country_code ?? (initialCountry ? countryByCode(initialCountry)?.code : null) ?? null;
  if (!code) return [];
  const c = countryByCode(code);
  const country: Stop = { name: c?.name ?? code, place_id: null, lat: null, lng: null, country_code: code, scale: "country" };
  const towns = (plan?.places ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name): Stop => ({ name, place_id: null, lat: null, lng: null, country_code: code, scale: "area" }));
  return towns.length ? towns : [country];
}

/** A trip: where (any places on Google Maps, as many stops as you like) and when. */
export function PlanForm({ plan, initialCountry }: { plan?: Plan; initialCountry?: string | null }) {
  const router = useRouter();
  const [stops, setStops] = useState<Stop[]>(() => stopsOf(plan, initialCountry));
  const [from, setFrom] = useState(plan?.start_date ?? "");
  const [to, setTo] = useState(plan?.end_date ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const countries = [...new Set(stops.map((s) => s.country_code).filter((c): c is string => !!c && !!countryByCode(c)))];
  const valid = countries.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && to >= from;

  function add(p: PickedPlaceLite) {
    setError(null);
    if (!p.countryCode || !countryByCode(p.countryCode)) {
      setError("That place isn't in a country we know. Try the town it's in?");
      return;
    }
    const s = stopOf(p);
    setStops((list) => (list.some((x) => (x.place_id && x.place_id === s.place_id) || x.name.toLowerCase() === s.name.toLowerCase()) ? list : [...list, s].slice(0, 20)));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const towns = stops.filter((s) => s.scale !== "country").map((s) => s.name);
    const row = {
      kind: "trip",
      stops,
      countries,
      country_code: countries[0],
      places: towns.join(", ").slice(0, 200),
      start_date: from,
      end_date: to,
      updated_at: new Date().toISOString(),
    };
    const res = plan ? await supabase.from("trip_plans").update(row).eq("id", plan.id).select("id").single() : await supabase.from("trip_plans").insert(row).select("id").single();
    if (res.error || !res.data) {
      setError(to < from ? "The trip has to end after it starts." : "That didn't save. Try again?");
      setBusy(false);
      return;
    }
    router.replace(`/plans/${res.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div>
        <label className="eyebrow" htmlFor="plan-where">
          Your stops
        </label>
        {stops.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {stops.map((s, i) => (
              <li key={`${s.place_id ?? s.name}-${i}`}>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent py-1.5 pl-3 pr-1.5 text-xs font-semibold text-white">
                  {s.scale === "country" ? <span>{countryByCode(s.country_code)?.flag}</span> : <MapPin size={12} aria-hidden />}
                  {s.name}
                  {s.scale !== "country" && s.country_code && <span className="font-normal text-white/80">· {countryByCode(s.country_code)?.name}</span>}
                  <button type="button" onClick={() => setStops((list) => list.filter((_, j) => j !== i))} aria-label={`Remove ${s.name}`} className="rounded-full p-0.5 hover:bg-white/20">
                    <X size={12} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2">
          <PlacePicker id="plan-where" mode="stop" onPick={add} autoFocus={!plan && stops.length === 0} placeholder={stops.length ? "Add another stop" : "A country, city, island or hotel"} />
        </div>
        <p className="mt-1.5 text-xs text-muted">Anywhere on Google Maps. Add as many stops as you like.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="eyebrow" htmlFor="plan-from">
            From
          </label>
          <input
            id="plan-from"
            type="date"
            className="field mt-2"
            value={from}
            min={plan ? undefined : today}
            onChange={(e) => {
              setFrom(e.target.value);
              if (!to || to < e.target.value) setTo(e.target.value);
            }}
          />
        </div>
        <div>
          <label className="eyebrow" htmlFor="plan-to">
            Until
          </label>
          <input id="plan-to" type="date" className="field mt-2" value={to} min={from || today} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <button type="submit" disabled={!valid || busy} className={cn("btn-accent w-full", busy && "opacity-70")}>
        {plan ? "Save" : "Plan my trip"}
      </button>
      <p className="text-center text-xs text-muted">Only you see your plans. It joins your map once you&rsquo;ve been.</p>
    </form>
  );
}
