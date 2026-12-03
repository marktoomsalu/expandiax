import Link from "next/link";
import { CalendarDays, ChevronRight, Plane } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { stockPhotoFor } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { plansOn } from "@/lib/plans/release";
import { nextPlan } from "@/lib/plans/planData";
import { countdownLabel, dateRangeLabel, todayIn } from "@/lib/plans/core";

/** My World: the next trip you're planning, or a quiet way to plan one (Before you go, app 1.3). */
export async function NextTripCard({ userId }: { userId: string }) {
  if (!(await plansOn())) return null;
  const today = todayIn(null);
  const plan = await nextPlan(createClient(), userId, today);
  if (!plan)
    return (
      <Link href="/plans/new" className="mt-6 flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-3 text-sm hover:border-accent">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Plane size={16} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Going somewhere soon?</span>
          <span className="block text-xs text-muted">Plan the trip: your list, friends&rsquo; tips and what&rsquo;s on while you&rsquo;re there</span>
        </span>
        <ChevronRight size={16} className="text-muted" aria-hidden />
      </Link>
    );
  const c = countryByCode(plan.country_code);
  const photo = stockPhotoFor(plan.country_code, plan.id);
  return (
    <Link href={`/plans/${plan.id}`} className="group relative mt-6 flex h-28 items-end overflow-hidden rounded-2xl bg-[#2b0b2e]">
      {photo && <StockImage photo={photo} sizes="(max-width: 768px) 100vw, 768px" aspect="4:1" className="transition-transform duration-500 group-hover:scale-105" />}
      <span className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" aria-hidden />
      <span className="relative px-4 pb-3.5 text-white">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/75">Your next trip · {countdownLabel(plan, today)}</span>
        <span className="mt-0.5 block font-serif text-2xl leading-tight">
          {c?.flag} {c?.name ?? plan.country_code}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-white/85">
          <CalendarDays size={12} aria-hidden /> {dateRangeLabel(plan.start_date, plan.end_date)}
          {plan.places && ` · ${plan.places}`}
        </span>
      </span>
      <ChevronRight size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80" aria-hidden />
    </Link>
  );
}
