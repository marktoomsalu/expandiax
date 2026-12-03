import Link from "next/link";
import { Plane, Ticket } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { countdownLabel, dateRangeLabel, planName, planPhase, todayIn, type TripPlan } from "@/lib/plans/core";

/** Your plans that aren't over yet, trips and events together, soonest first. */
export function ComingUp({ plans, title = "Coming up" }: { plans: (TripPlan & { count?: number })[]; title?: string }) {
  const today = todayIn(null);
  const ahead = plans.filter((p) => planPhase(p, today) !== "over");
  if (!ahead.length) return null;
  return (
    <>
      <p className="eyebrow mt-8">{title}</p>
      <ul className="card mt-2 divide-y divide-line">
        {ahead.map((p) => {
          const c = countryByCode(p.country_code);
          const Icon = p.kind === "event" ? Ticket : Plane;
          const sub = p.kind === "event" ? [p.event?.venue, p.event?.city].filter(Boolean).join(", ") || dateRangeLabel(p.start_date, p.end_date) : `${dateRangeLabel(p.start_date, p.end_date)}${p.count ? ` · ${p.count} on your list` : ""}`;
          return (
            <li key={p.id}>
              <Link href={`/plans/${p.id}`} className="flex items-center gap-3 px-3.5 py-3 hover:bg-raised">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Icon size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {p.kind === "trip" && c ? `${c.flag} ` : ""}
                    {planName(p, (code) => countryByCode(code)?.name, p.country_code)}
                  </span>
                  <span className="block truncate text-xs text-muted">{sub}</span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-accent">{countdownLabel(p, today)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
