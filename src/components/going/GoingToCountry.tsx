"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plane, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { dateRangeLabel } from "@/lib/plans/core";
import { tapSuccess } from "@/lib/haptics";

type Trip = { id: string; start_date: string; end_date: string };

/**
 * "I'm going": a trip to this country, with dates. No planning page, just
 * a mark: it shows on My World under Coming up, and once you're back it
 * asks for the photos and becomes a trip in your world.
 */
export function GoingToCountry({ code, name, trip }: { code: string; name: string; trip: Trip | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(trip?.start_date ?? "");
  const [to, setTo] = useState(trip?.end_date ?? "");
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && to >= from;

  async function save() {
    if (!valid) return;
    setBusy(true);
    const supabase = createClient();
    const row = { kind: "trip", country_code: code, countries: [code], start_date: from, end_date: to, updated_at: new Date().toISOString() };
    if (trip) await supabase.from("trip_plans").update(row).eq("id", trip.id);
    else await supabase.from("trip_plans").insert(row);
    tapSuccess();
    setBusy(false);
    setOpen(false);
    router.refresh();
  }
  async function remove() {
    if (!trip) return;
    setBusy(true);
    await createClient().from("trip_plans").delete().eq("id", trip.id);
    setBusy(false);
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="relative">
      {trip && !open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn-ghost !py-2 text-sm">
          <Check size={15} className="text-accent" /> Going · {dateRangeLabel(trip.start_date, trip.end_date)}
        </button>
      ) : (
        !open && (
          <button type="button" onClick={() => setOpen(true)} className="btn-ghost !py-2 text-sm">
            <Plane size={15} /> I&rsquo;m going
          </button>
        )
      )}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="card w-[min(92vw,22rem)] p-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-serif text-lg leading-tight">When are you going to {name}?</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-mr-1 rounded-full p-1 text-muted hover:text-ink">
                <X size={16} />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs font-semibold text-muted">
                From
                <input type="date" className="field mt-1 !py-2 text-sm" value={from} min={trip ? undefined : today} onChange={(e) => {
                  setFrom(e.target.value);
                  if (!to || to < e.target.value) setTo(e.target.value);
                }} />
              </label>
              <label className="text-xs font-semibold text-muted">
                Until
                <input type="date" className="field mt-1 !py-2 text-sm" value={to} min={from || today} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted">It shows under Coming up on My World. Once you&rsquo;re back, add your photos and it becomes a trip in your world.</p>
            <div className="mt-3 flex items-center gap-3">
              <button type="button" disabled={!valid || busy} onClick={save} className="btn-accent !py-2 text-sm">
                {busy ? "Saving…" : trip ? "Save" : "I'm going"}
              </button>
              {trip && (
                <button type="button" disabled={busy} onClick={remove} className="text-sm text-muted hover:text-ink">
                  Not going after all
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
