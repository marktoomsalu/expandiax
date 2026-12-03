import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { PlanForm } from "@/components/plans/PlanForm";

export const metadata = { title: "Plan a trip" };
export const dynamic = "force-dynamic";

export default async function NewPlanPage({ searchParams }: { searchParams: { country?: string } }) {
  if (!(await plansOn())) notFound();
  const user = await getAuthUser();
  if (!user) redirect("/sign-in?next=/plans/new");
  return (
    <div className="mx-auto max-w-xl px-5 pb-24 pt-8">
      <Link href="/plans" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> Your trips ahead
      </Link>
      <p className="eyebrow mt-6">Before you go</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight">Where are you going?</h1>
      <p className="mt-2 text-sm text-muted">Only you see your plans. Once you&rsquo;re back, it becomes a trip in your world.</p>
      <div className="mt-8">
        <PlanForm initialCountry={searchParams.country ?? null} />
      </div>
    </div>
  );
}
