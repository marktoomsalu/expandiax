import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Plane, Ticket } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { stockPhotoFor } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { plansOn } from "@/lib/plans/release";
import { dateRangeLabel } from "@/lib/plans/core";
import { AskToJoin } from "@/components/plans/AskToJoin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plan it together", robots: { index: false } };

type Preview = { plan_id: string; kind: string; label: string; country_code: string | null; start_date: string; end_date: string; owner_name: string; owner_avatar: string | null; members: number; my_status: string | null };

/** Someone shared their plan's link: who's planning what, and asking to join. Never the plan itself. */
export default async function JoinPlanPage({ params }: { params: { code: string } }) {
  if (!(await plansOn())) notFound();
  const code = params.code.slice(0, 40);
  const user = await getAuthUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/plans/join/${code}`)}`);
  const { data } = await createClient().rpc("plan_preview", { p_code: code }).maybeSingle();
  const p = data as Preview | null;
  if (!p) notFound();
  if (p.my_status === "joined") redirect(`/plans/${p.plan_id}`);
  const c = countryByCode(p.country_code);
  const photo = p.kind === "trip" ? stockPhotoFor(p.country_code, p.plan_id) : null;
  const first = p.owner_name.split(" ")[0];

  return (
    <div className="mx-auto max-w-md px-5 pb-24 pt-8">
      <div className="relative h-72 overflow-hidden rounded-[32px] bg-gradient-to-br from-[#2b0b2e] to-[#4a1240] shadow-xl">
        {photo && <StockImage photo={photo} sizes="448px" aspect="3:2" priority />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
            {p.kind === "event" ? <Ticket size={12} aria-hidden /> : <Plane size={12} aria-hidden />} {p.kind === "event" ? "An event" : "A trip"}
          </p>
          <h1 className="mt-1 font-serif text-4xl leading-none">
            {p.kind === "trip" && c ? `${c.flag} ` : ""}
            {p.label}
          </h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
            <CalendarDays size={13} aria-hidden /> {dateRangeLabel(p.start_date, p.end_date)}
          </p>
        </div>
      </div>
      <div className="mt-6 flex items-center gap-3">
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-raised">
          {p.owner_avatar ? <Image src={p.owner_avatar} alt="" fill sizes="96px" className="object-cover" /> : <span className="flex h-full items-center justify-center font-serif text-muted">{first.charAt(0)}</span>}
        </span>
        <p className="text-sm">
          <b className="font-semibold">{first}</b> <span className="text-muted">is planning this{p.members > 1 ? ` with ${p.members - 1} ${p.members === 2 ? "other" : "others"}` : ""} and shared it with you.</span>
        </p>
      </div>
      <AskToJoin code={code} status={p.my_status} planId={p.plan_id} name={first} />
    </div>
  );
}
