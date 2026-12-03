import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ChevronRight, Plane, Ticket } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { loadPlans } from "@/lib/plans/planData";
import { PlanForm } from "@/components/plans/PlanForm";
import { EventForm } from "@/components/plans/EventForm";
import { ComingUp } from "@/components/plans/ComingUp";
import { cn } from "@/lib/utils";

export const metadata = { title: "Plan" };
export const dynamic = "force-dynamic";

const CHOICES = [
  { kind: "trip", src: "/site/photos/GR.jpg", Icon: Plane, title: "A trip", text: "Somewhere you're going: a country, a city, an island" },
  { kind: "event", src: "/site/events/e02.jpg", Icon: Ticket, title: "An event", text: "A concert, festival, match or race you're going to" },
] as const;

export default async function NewPlanPage({ searchParams }: { searchParams: { kind?: string; country?: string } }) {
  if (!(await plansOn())) notFound();
  const user = await getAuthUser();
  if (!user) redirect("/sign-in?next=/plans/new");
  const kind = searchParams.kind === "trip" || searchParams.country ? "trip" : searchParams.kind === "event" ? "event" : null;

  if (!kind) {
    const plans = await loadPlans(createClient(), user.id);
    return (
      <div className="mx-auto max-w-xl px-5 pb-24 pt-8">
        <Link href="/plans" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} aria-hidden /> Your plans
        </Link>
        <h1 className="mt-6 font-serif text-4xl leading-tight">What are you planning?</h1>
        <div className="mt-6 space-y-3">
          {CHOICES.map(({ kind: k, src, Icon, title, text }) => (
            <Link key={k} href={`/plans/new?kind=${k}`} className="group relative flex h-44 items-end overflow-hidden rounded-3xl">
              <Image src={src} alt="" fill sizes="(max-width: 576px) 100vw, 576px" className="object-cover transition-transform duration-500 group-hover:scale-105" priority />
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" aria-hidden />
              <span className="relative flex w-full items-end justify-between gap-3 px-5 pb-4 text-white">
                <span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur">
                    <Icon size={17} aria-hidden />
                  </span>
                  <span className="mt-2 block font-serif text-3xl leading-none">{title}</span>
                  <span className="mt-1 block text-sm text-white/80">{text}</span>
                </span>
                <ChevronRight size={22} className="mb-1 shrink-0" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
        <ComingUp plans={plans} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-5 pb-24 pt-8">
      <Link href="/plans/new" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> Plan
      </Link>
      <div className="mt-5 grid grid-cols-2 rounded-full bg-raised p-1 text-sm font-semibold" role="tablist">
        {CHOICES.map(({ kind: k, Icon, title }) => (
          <Link key={k} href={`/plans/new?kind=${k}`} replace role="tab" aria-selected={kind === k} className={cn("flex items-center justify-center gap-1.5 rounded-full py-2", kind === k ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
            <Icon size={15} aria-hidden /> {title}
          </Link>
        ))}
      </div>
      <h1 className="mt-6 font-serif text-4xl leading-tight">{kind === "trip" ? "Where are you going?" : "Which event?"}</h1>
      <div className="mt-6">{kind === "trip" ? <PlanForm initialCountry={searchParams.country ?? null} /> : <EventForm />}</div>
    </div>
  );
}
