"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/**
 * Back from a trip you said you were going on: make it a trip in your
 * world (the country, a visit with those dates), then go add the photos.
 */
export function WelcomeBack({ trip, userId, name }: { trip: { id: string; country_code: string; start_date: string; end_date: string }; userId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const code = trip.country_code;

  async function add() {
    setBusy(true);
    setFailed(false);
    const supabase = createClient();
    await supabase.from("visited_countries").upsert({ user_id: userId, country_code: code, country_name: name }, { onConflict: "user_id,country_code", ignoreDuplicates: true });
    const { data: country } = await supabase.from("visited_countries").select("id").eq("user_id", userId).eq("country_code", code).maybeSingle();
    let visitId: string | undefined;
    if (country) {
      const { data: same } = await supabase.from("country_visits").select("id").eq("visited_country_id", country.id).eq("visited_from", trip.start_date).eq("visited_to", trip.end_date).maybeSingle();
      visitId = same?.id as string | undefined;
      if (!visitId) {
        const { data: visit } = await supabase
          .from("country_visits")
          .insert({ visited_country_id: country.id, year: Number(trip.start_date.slice(0, 4)), visited_from: trip.start_date, visited_to: trip.end_date, date_precision: "day", kind: "trip", show_in_feed: true })
          .select("id")
          .single();
        visitId = visit?.id as string | undefined;
      }
    }
    if (!visitId) {
      setBusy(false);
      setFailed(true);
      return;
    }
    await supabase.from("trip_plans").update({ became_visit_id: visitId, welcome_sent_at: new Date().toISOString() }).eq("id", trip.id);
    router.push(`/my-world/${code.toLowerCase()}/visits/${visitId}/edit#photos`);
  }

  return (
    <div className="mt-3 overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c] p-5 text-white shadow-lg">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">Welcome home</p>
      <p className="mt-1 font-serif text-2xl leading-tight">How was {name}?</p>
      <p className="mt-1.5 text-sm text-white/90">Add the trip to your world and pick your favourite photos while it&rsquo;s fresh.</p>
      <button type="button" onClick={add} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#2b0b2e]">
        <Camera size={16} aria-hidden /> {busy ? "Adding…" : "Add my photos"}
      </button>
      {failed && <p className="mt-2 text-xs text-white/90">That didn&rsquo;t work. Try again in a moment.</p>}
    </div>
  );
}
