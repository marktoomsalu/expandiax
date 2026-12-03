"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Avatar, Burst, spring, type Face } from "./TogetherParts";

/** Going with friends: who has a ticket. A tick pops on when you say you've got yours. */
export function Tickets({ planId, me, people, canEdit }: { planId: string; me: string; people: (Face & { has: boolean })[]; canEdit: boolean }) {
  const [mine, setMine] = useState(people.find((p) => p.id === me)?.has ?? false);
  async function toggle() {
    const next = !mine;
    setMine(next);
    await createClient().from("plan_members").update({ has_ticket: next }).eq("plan_id", planId).eq("user_id", me);
  }
  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl">Tickets</h2>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {people.map((p) => {
          const has = p.id === me ? mine : p.has;
          return (
            <li key={p.id} className="flex flex-col items-center rounded-2xl border border-line bg-surface px-2 py-3">
              <span className="relative">
                <Avatar p={p} size={42} />
                <AnimatePresence>
                  {has && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white ring-2 ring-surface">
                      <Check size={11} aria-hidden />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span className="mt-1.5 max-w-full truncate text-xs font-semibold">{p.id === me ? "You" : p.display_name.split(" ")[0]}</span>
              <span className="text-[10px] text-muted">{has ? "Has a ticket" : "Not yet"}</span>
            </li>
          );
        })}
      </ul>
      {canEdit && (
        <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={toggle} className={cn("relative mt-3 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold", mine ? "bg-raised text-ink" : "bg-accent text-white")}>
          {mine ? "Got it, thanks" : "I've got my ticket"}
          <Burst show={mine} />
        </motion.button>
      )}
    </section>
  );
}
