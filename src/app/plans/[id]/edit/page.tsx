import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { loadPlan } from "@/lib/plans/planData";
import { PlanForm } from "@/components/plans/PlanForm";

export const metadata = { title: "Change your trip" };
export const dynamic = "force-dynamic";

export default async function EditPlanPage({ params }: { params: { id: string } }) {
  if (!(await plansOn())) notFound();
  const user = await getAuthUser();
  if (!user) redirect("/sign-in");
  const found = await loadPlan(createClient(), user.id, params.id);
  if (!found) notFound();
  // An event's details come from its listing (or were set when planned).
  if (found.plan.kind === "event") redirect(`/plans/${params.id}`);
  return (
    <div className="mx-auto max-w-xl px-5 pb-24 pt-8">
      <Link href={`/plans/${params.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> Back to the trip
      </Link>
      <h1 className="mt-6 font-serif text-4xl leading-tight">Change your trip</h1>
      <div className="mt-8">
        <PlanForm plan={found.plan} />
      </div>
    </div>
  );
}
