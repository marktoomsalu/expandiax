"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { NewPlace } from "@/lib/plans/core";
import { cn } from "@/lib/utils";

export async function addPlaces(planId: string, places: NewPlace[]): Promise<number> {
  if (!places.length) return 0;
  const supabase = createClient();
  // Leave out ones already on the list (same name), then add the rest.
  const { data: have } = await supabase.from("trip_plan_places").select("name").eq("plan_id", planId);
  const taken = new Set((have ?? []).map((p) => (p.name as string).trim().toLowerCase()));
  const rows = [];
  for (const p of places) {
    const k = p.name.trim().toLowerCase();
    if (!k || taken.has(k)) continue;
    taken.add(k);
    rows.push({
      plan_id: planId,
      name: p.name.trim().slice(0, 200),
      category: p.category,
      address: (p.address ?? "").slice(0, 300),
      lat: p.lat ?? null,
      lng: p.lng ?? null,
      note: (p.note ?? "").slice(0, 500),
      source: p.source,
      source_label: (p.source_label ?? "").slice(0, 80),
      url: p.url && /^https:\/\//.test(p.url) ? p.url.slice(0, 1000) : null,
      google_place_id: p.google_place_id && /^[A-Za-z0-9_-]{10,300}$/.test(p.google_place_id) ? p.google_place_id : null,
    });
  }
  if (!rows.length) return 0;
  const { error } = await supabase.from("trip_plan_places").insert(rows);
  return error ? 0 : rows.length;
}

/** "+ Add to my list" for a tip or a suggestion. */
export function AddToPlan({ planId, place, label = "Add", className, onLight = true }: { planId: string; place: NewPlace; label?: string; className?: string; onLight?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  return (
    <button
      type="button"
      disabled={state !== "idle"}
      onClick={async () => {
        setState("busy");
        await addPlaces(planId, [place]);
        setState("done");
        router.refresh();
      }}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
        state === "done" ? "bg-accent text-white" : onLight ? "border border-line bg-surface hover:border-accent hover:text-accent" : "bg-white/90 text-[#2b0b2e]",
        className
      )}
    >
      {state === "done" ? <Check size={12} aria-hidden /> : <Plus size={12} aria-hidden />} {state === "done" ? "Added" : label}
    </button>
  );
}
