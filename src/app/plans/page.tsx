import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { stockPhotoFor } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { plansOn } from "@/lib/plans/release";
import { loadPlans } from "@/lib/plans/planData";
import { countdownLabel, dateRangeLabel, planPhase, todayIn } from "@/lib/plans/core";

export const metadata = { title: "Your trips ahead" };
export const dynamic = "force-dynamic";

export default async function PlansPage() {
  if (!(await plansOn())) notFound();
  const user = await getAuthUser();
  if (!user) redirect("/sign-in?next=/plans");
  const plans = await loadPlans(createClient(), user.id);
  const today = todayIn(null);
  const ahead = plans.filter((p) => planPhase(p, today) !== "over");
  const past = plans.filter((p) => planPhase(p, today) === "over").reverse();

  return (
    <div className="mx-auto max-w-2xl px-5 pb-24 pt-8">
      <p className="eyebrow">Before you go</p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <h1 className="font-serif text-4xl leading-tight">Your trips ahead</h1>
        <Link href="/plans/new" className="btn-accent shrink-0 !px-4 !py-2 text-sm">
          <Plus size={16} aria-hidden /> Plan a trip
        </Link>
      </div>

      {ahead.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-line px-6 py-10 text-center">
          <p className="font-serif text-2xl">Where to next?</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Add the country and the dates. Keep the places you want to see, bring your Google Maps lists, and see what&rsquo;s on while you&rsquo;re there.</p>
          <Link href="/plans/new" className="btn-accent mt-5 inline-flex">
            <Plus size={16} aria-hidden /> Plan a trip
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {ahead.map((p) => (
            <PlanCard key={p.id} plan={p} today={today} />
          ))}
        </ul>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-10 font-serif text-2xl">Been and back</h2>
          <ul className="mt-3 space-y-3">
            {past.map((p) => (
              <PlanCard key={p.id} plan={p} today={today} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PlanCard({ plan, today }: { plan: Awaited<ReturnType<typeof loadPlans>>[number]; today: string }) {
  const c = countryByCode(plan.country_code);
  const photo = stockPhotoFor(plan.country_code, plan.id);
  return (
    <li>
      <Link href={`/plans/${plan.id}`} className="group relative block h-40 overflow-hidden rounded-3xl bg-[#2b0b2e]">
        {photo && <StockImage photo={photo} sizes="(max-width: 672px) 100vw, 672px" aspect="16:7" className="transition-transform duration-500 group-hover:scale-105" />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10" aria-hidden />
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#2b0b2e]">{countdownLabel(plan, today)}</span>
        <span className="absolute inset-x-0 bottom-0 px-5 pb-4 text-white">
          <span className="block font-serif text-3xl leading-none">
            {c?.flag} {c?.name ?? plan.country_code}
          </span>
          <span className="mt-1.5 flex items-center gap-1.5 text-sm text-white/85">
            <CalendarDays size={13} aria-hidden /> {dateRangeLabel(plan.start_date, plan.end_date)}
            {plan.places && <> · {plan.places}</>}
            {plan.count > 0 && <> · {plan.count} on your list</>}
          </span>
        </span>
      </Link>
    </li>
  );
}
