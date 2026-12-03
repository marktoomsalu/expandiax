"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COUNTRIES, countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";

type Plan = { id: string; country_code: string; places: string; start_date: string; end_date: string };

/** Where and when: a new trip you're planning, or changing one. */
export function PlanForm({ plan, initialCountry }: { plan?: Plan; initialCountry?: string | null }) {
  const router = useRouter();
  const [code, setCode] = useState(plan?.country_code ?? (initialCountry && countryByCode(initialCountry) ? initialCountry.toUpperCase() : ""));
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(plan?.start_date ?? "");
  const [to, setTo] = useState(plan?.end_date ?? "");
  const [places, setPlaces] = useState(plan?.places ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const country = countryByCode(code);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return COUNTRIES.filter((c) => c.name.toLowerCase().startsWith(t) || c.name.toLowerCase().includes(` ${t}`) || c.capital.toLowerCase().startsWith(t)).slice(0, 6);
  }, [q]);

  const today = new Date().toISOString().slice(0, 10);
  const valid = !!country && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && to >= from;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const row = { country_code: code, start_date: from, end_date: to, places: places.trim().slice(0, 200), updated_at: new Date().toISOString() };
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
        <label className="eyebrow" htmlFor="plan-country">
          Where to
        </label>
        {country ? (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-3">
            <span className="text-base">
              <span className="mr-2">{country.flag}</span>
              {country.name}
            </span>
            {!plan && (
              <button type="button" onClick={() => setCode("")} className="text-sm font-medium text-accent">
                Change
              </button>
            )}
          </div>
        ) : (
          <div className="relative mt-2">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input id="plan-country" className="field pl-10" placeholder="Search a country" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoFocus />
            {matches.length > 0 && (
              <ul className="card absolute inset-x-0 top-full z-10 mt-1 overflow-hidden shadow-lg">
                {matches.map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => {
                        setCode(c.code);
                        setQ("");
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-raised"
                    >
                      <span>{c.flag}</span> {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="eyebrow" htmlFor="plan-from">
            From
          </label>
          <input id="plan-from" type="date" className="field mt-2" value={from} min={plan ? undefined : today} onChange={(e) => {
            setFrom(e.target.value);
            if (!to || to < e.target.value) setTo(e.target.value);
          }} />
        </div>
        <div>
          <label className="eyebrow" htmlFor="plan-to">
            Until
          </label>
          <input id="plan-to" type="date" className="field mt-2" value={to} min={from || today} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="eyebrow" htmlFor="plan-places">
          Towns or islands <span className="normal-case tracking-normal text-muted/70">(optional)</span>
        </label>
        <input id="plan-places" className="field mt-2" placeholder={country?.code === "GR" ? "Naxos, Paros" : `${country?.capital ?? "Lisbon"}, …`} value={places} maxLength={200} onChange={(e) => setPlaces(e.target.value)} />
        <p className="mt-1.5 text-xs text-muted">Suggestions are picked for these.</p>
      </div>

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <button type="submit" disabled={!valid || busy} className={cn("btn-accent w-full", busy && "opacity-70")}>
        {plan ? "Save" : "Start planning"}
      </button>
      <p className="text-center text-xs text-muted">Only you see your plans. It joins your map once you&rsquo;ve been.</p>
    </form>
  );
}
