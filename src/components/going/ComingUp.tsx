import Link from "next/link";
import { Ticket } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { plansOn } from "@/lib/plans/release";
import { countdownLabel, dateRangeLabel, todayIn, upcomingHref } from "@/lib/plans/core";
import { WelcomeBack } from "./WelcomeBack";

type Trip = { id: string; country_code: string; start_date: string; end_date: string; became_visit_id: string | null };
type Going = { event_key: string; name: string; event_date: string; venue: string; city: string; country_code: string | null; category: string; url: string | null; image: string | null };

/**
 * My World: what's coming up, trips you said you're going on and events
 * you're going to, soonest first; and a trip you're back from, waiting
 * for its photos.
 */
export async function ComingUp({ userId }: { userId: string }) {
  if (!(await plansOn())) return null;
  const supabase = createClient();
  const today = todayIn(null);
  const back = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: trips }, { data: going }] = await Promise.all([
    supabase.from("trip_plans").select("id, country_code, start_date, end_date, became_visit_id").eq("user_id", userId).eq("kind", "trip").gte("end_date", back).order("start_date").limit(12),
    supabase.from("event_interest").select("event_key, name, event_date, venue, city, country_code, category, url, image").eq("user_id", userId).eq("going", true).gte("event_date", today).order("event_date").limit(8),
  ]);
  const all = ((trips ?? []) as Trip[]).filter((t) => t.country_code && countryByCode(t.country_code));
  const ahead = all.filter((t) => t.end_date >= today);
  const home = all.filter((t) => t.end_date < today && !t.became_visit_id);
  const events = (going ?? []) as Going[];
  if (!ahead.length && !home.length && !events.length) return null;

  type Item = { date: string; node: React.ReactNode };
  const items: Item[] = [
    ...ahead.map((t) => {
      const c = countryByCode(t.country_code)!;
      return {
        date: t.start_date,
        node: (
          <Link href={`/explore/country/${t.country_code.toLowerCase()}`} className="flex items-center gap-3 px-3.5 py-3 hover:bg-raised">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-lg">{c.flag}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{c.name}</span>
              <span className="block truncate text-xs text-muted">{dateRangeLabel(t.start_date, t.end_date)}</span>
            </span>
            <span className="shrink-0 text-[11px] font-semibold text-accent">{countdownLabel(t, today)}</span>
          </Link>
        ),
      };
    }),
    ...events.map((e) => ({
      date: e.event_date,
      node: (
        <Link href={upcomingHref({ key: e.event_key, name: e.name, date: e.event_date, venue: e.venue, city: e.city, countryCode: e.country_code, category: e.category, url: e.url, image: e.image })} className="flex items-center gap-3 px-3.5 py-3 hover:bg-raised">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-accent">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {e.image ? <img src={e.image} alt="" className="h-full w-full object-cover" /> : <Ticket size={16} aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{e.name}</span>
            <span className="block truncate text-xs text-muted">{[e.venue, e.city].filter(Boolean).join(", ")}</span>
          </span>
          <span className="shrink-0 text-[11px] font-semibold text-accent">{countdownLabel({ start_date: e.event_date, end_date: e.event_date }, today)}</span>
        </Link>
      ),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="mt-6" aria-labelledby="cu-h">
      {home.map((t) => (
        <WelcomeBack key={t.id} trip={t} userId={userId} name={countryByCode(t.country_code)!.name} />
      ))}
      {items.length > 0 && (
        <>
          <h2 id="cu-h" className="eyebrow mt-4">
            Coming up
          </h2>
          <ul className="card mt-2 divide-y divide-line">
            {items.map((it, i) => (
              <li key={i}>{it.node}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
