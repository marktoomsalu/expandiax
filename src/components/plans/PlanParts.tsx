"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { openChat, type ChatPerson } from "@/lib/chat";
import { cn } from "@/lib/utils";

/** Change the trip's dates and towns, or let it go. */
export function PlanActions({ planId, countryName }: { planId: string; countryName: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    await createClient().from("trip_plans").delete().eq("id", planId);
    router.replace("/plans");
    router.refresh();
  }

  return (
    <div className="mt-10 border-t border-line pt-5 text-sm">
      {asking ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted">Remove the {countryName} trip and its list?</span>
          <button type="button" onClick={remove} disabled={busy} className="font-semibold text-red-600 dark:text-red-400">
            {busy ? "Removing…" : "Remove"}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="text-muted hover:text-ink">
            Keep it
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-5 text-muted">
          <Link href={`/plans/${planId}/edit`} className="inline-flex items-center gap-1.5 hover:text-ink">
            <Pencil size={14} aria-hidden /> Change dates or towns
          </Link>
          <button type="button" onClick={() => setAsking(true)} className="inline-flex items-center gap-1.5 hover:text-ink">
            <Trash2 size={14} aria-hidden /> Remove trip
          </button>
        </div>
      )}
    </div>
  );
}

/** Ask someone who's been: opens a message to them about this country. */
export function AskButton({ person, code, name, className }: { person: ChatPerson; code: string; name: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openChat({ view: "draft", person, place: { code, name } })}
      className={cn("inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent hover:text-white", className)}
    >
      <MessageCircle size={12} aria-hidden /> Ask
    </button>
  );
}

/**
 * The trip is over: make it a trip in their world (the country, a visit
 * with these dates and the towns as its places), then go add the photos.
 */
export function WelcomeHome({ plan, userId, countryName, towns }: { plan: { id: string; country_code: string; start_date: string; end_date: string }; userId: string; countryName: string; towns: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const code = plan.country_code;

  async function addTrip() {
    setBusy(true);
    setFailed(false);
    const supabase = createClient();
    await supabase.from("visited_countries").upsert({ user_id: userId, country_code: code, country_name: countryName }, { onConflict: "user_id,country_code", ignoreDuplicates: true });
    const { data: country } = await supabase.from("visited_countries").select("id").eq("user_id", userId).eq("country_code", code).maybeSingle();
    if (!country) {
      setBusy(false);
      setFailed(true);
      return;
    }
    // The same trip already there (added another way): use it.
    const { data: same } = await supabase.from("country_visits").select("id").eq("visited_country_id", country.id).eq("visited_from", plan.start_date).eq("visited_to", plan.end_date).maybeSingle();
    let visitId = same?.id as string | undefined;
    if (!visitId) {
      const { data: visit } = await supabase
        .from("country_visits")
        .insert({
          visited_country_id: country.id,
          year: Number(plan.start_date.slice(0, 4)),
          visited_from: plan.start_date,
          visited_to: plan.end_date,
          date_precision: "day",
          kind: "trip",
          show_in_feed: true,
        })
        .select("id")
        .single();
      visitId = visit?.id as string | undefined;
      if (visitId && towns.length) {
        await supabase.from("country_cities").insert(towns.map((t, i) => ({ visited_country_id: country.id, country_visit_id: visitId, city_name: t.slice(0, 80), position: i })));
      }
    }
    if (!visitId) {
      setBusy(false);
      setFailed(true);
      return;
    }
    await supabase.from("trip_plans").update({ became_visit_id: visitId, welcome_sent_at: new Date().toISOString() }).eq("id", plan.id);
    router.push(`/my-world/${code.toLowerCase()}/visits/${visitId}`);
  }

  return (
    <div className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c] p-5 text-white shadow-lg">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">Welcome home</p>
      <p className="mt-1 font-serif text-2xl leading-tight">How was {countryName}?</p>
      <p className="mt-1.5 text-sm text-white/90">Add the trip to your world and pick your favourite photos while it&rsquo;s fresh.</p>
      <button type="button" onClick={addTrip} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#2b0b2e]">
        <Camera size={16} aria-hidden /> {busy ? "Adding…" : "Add my photos"}
      </button>
      {failed && <p className="mt-2 text-xs text-white/90">That didn&rsquo;t work. Try again in a moment.</p>}
    </div>
  );
}
