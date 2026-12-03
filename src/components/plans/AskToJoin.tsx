"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Burst } from "./TogetherParts";

/** Ask to plan together with the link (or join straight away if you were invited). */
export function AskToJoin({ code, status, planId, name }: { code: string; status: string | null; planId: string; name: string }) {
  const router = useRouter();
  const [state, setState] = useState<string | null>(status);
  const [busy, setBusy] = useState(false);
  async function ask() {
    setBusy(true);
    const { data } = await createClient().rpc("request_plan_join", { p_code: code });
    setBusy(false);
    setState((data as string) ?? "failed");
    if (data === "joined") router.push(`/plans/${planId}`);
  }
  const asked = state === "requested";
  return (
    <div className="mt-6">
      <AnimatePresence mode="wait" initial={false}>
        {asked ? (
          <motion.div key="asked" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl bg-accent-soft p-5 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white">
              <Check size={20} aria-hidden />
            </span>
            <p className="mt-3 font-serif text-xl">Asked</p>
            <p className="mt-1 text-sm text-muted">You&rsquo;ll get a notification when {name} or someone planning says yes.</p>
          </motion.div>
        ) : (
          <motion.button key="ask" type="button" whileTap={{ scale: 0.97 }} disabled={busy} onClick={ask} className="relative w-full rounded-full bg-accent py-3.5 text-sm font-semibold text-white shadow-lg shadow-accent/30">
            {busy ? "Asking…" : state === "invited" ? "Join and plan together" : "Ask to plan together"}
            <Burst show={busy} />
          </motion.button>
        )}
      </AnimatePresence>
      {state === "not_found" && <p className="mt-3 text-center text-sm text-muted">This link doesn&rsquo;t work any more.</p>}
    </div>
  );
}
