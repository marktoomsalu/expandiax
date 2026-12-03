"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Link2, Send, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type Face = { id: string; username: string; display_name: string; avatar_url: string | null };
export const spring = { type: "spring", stiffness: 420, damping: 30 } as const;

export function Avatar({ p, size = 28, className }: { p: Face; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-serif text-xs text-muted ring-2 ring-surface", className)} style={{ width: size, height: size }} title={p.display_name}>
      {p.avatar_url ? <Image src={p.avatar_url} alt="" fill sizes={`${size * 2}px`} className="object-cover" /> : p.display_name.charAt(0)}
    </span>
  );
}

/** A photo that drifts slowly (still, for people who ask for less motion). */
export function DriftPhoto({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className="absolute inset-0" initial={{ scale: reduce ? 1.03 : 1.12 }} animate={{ scale: 1.03 }} transition={{ duration: 14, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}

/** Rises into place: the hero's words, cards as they arrive. */
export function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** A little burst of dots when something is added: playful, quick, quiet. */
export function Burst({ show }: { show: boolean }) {
  const colors = ["#ff4f8b", "#ff9a3c", "#7c5cff", "#2dd4bf", "#facc15", "#ff4f8b"];
  return (
    <AnimatePresence>
      {show && (
        <span className="pointer-events-none absolute inset-0" aria-hidden>
          {colors.map((c, i) => {
            const a = (i / colors.length) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
                style={{ background: c }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(a) * 22, y: Math.sin(a) * 22, opacity: 0, scale: 0.4 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
            );
          })}
        </span>
      )}
    </AnimatePresence>
  );
}

const namesOf = (people: Face[], me: string) => {
  const n = people.map((p) => (p.id === me ? "You" : p.display_name.split(" ")[0]));
  return n.length <= 1 ? n[0] ?? "" : n.length === 2 ? `${n[0]} and ${n[1]}` : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
};

/** Who's planning, on the photo, with Invite. */
export function HeroPeople({ planId, members, me, candidates, canInvite }: { planId: string; members: Face[]; me: string; candidates: (Face & { note: string })[]; canInvite: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-2">
      <span className="flex">
        {members.slice(0, 5).map((p, i) => (
          <motion.span key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.3 + i * 0.07 }} className={i ? "-ml-2" : ""}>
            <Avatar p={p} size={30} className="ring-black/40" />
          </motion.span>
        ))}
      </span>
      <span className="min-w-0 truncate text-xs text-white/85">{members.length > 1 ? namesOf(members.slice(0, 4), me) : "Just you so far"}</span>
      {canInvite && (
        <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => setOpen(true)} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#2b0b2e] shadow-sm">
          <UserPlus size={13} aria-hidden /> Invite
        </motion.button>
      )}
      <AnimatePresence>{open && <InviteSheet planId={planId} members={members} candidates={candidates} onClose={() => setOpen(false)} />}</AnimatePresence>
    </div>
  );
}

/** Pick friends to plan with (faces fly up into who's planning), or share the plan's link. */
export function InviteSheet({ planId, members, candidates, onClose }: { planId: string; members: Face[]; candidates: (Face & { note: string })[]; onClose: () => void }) {
  const router = useRouter();
  const on = new Set(members.map((m) => m.id));
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const list = candidates.filter((c) => !on.has(c.id));
  const byId = new Map(candidates.map((c) => [c.id, c]));

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function invite() {
    setBusy(true);
    const supabase = createClient();
    for (const id of picked) await supabase.rpc("invite_to_plan", { p_plan: planId, p_user: id });
    setBusy(false);
    setSent(true);
    router.refresh();
    setTimeout(onClose, 900);
  }

  async function shareLink() {
    const { data } = await createClient().rpc("plan_invite_code", { p_plan: planId });
    if (!data) return;
    const url = `https://expandiax.com/plans/join/${data}`;
    const text = "Plan it with me on ExpandiaX";
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url });
        return;
      } catch {
        // Closed the share sheet: copy instead.
      }
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
  }

  return (
    <motion.div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inv-h"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={spring}
        className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 text-ink shadow-2xl sm:rounded-[28px]"
      >
        <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <p id="inv-h" className="font-serif text-2xl leading-tight">
              Plan it together
            </p>
            <p className="mt-1 text-sm text-muted">Friends you invite can add ideas, vote and shape the days. Only them.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-2xl bg-raised px-3 py-2">
          {members.map((m) => (
            <Avatar key={m.id} p={m} size={30} />
          ))}
          <AnimatePresence>
            {picked.map((id) => (
              <motion.span key={id} layout initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }} transition={spring}>
                <Avatar p={byId.get(id)!} size={30} className="ring-accent" />
              </motion.span>
            ))}
          </AnimatePresence>
          <span className="ml-auto text-xs text-muted">{members.length + picked.length} planning</span>
        </div>

        {list.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Everyone you follow is already here, or you don&rsquo;t follow anyone yet. Share the link instead.</p>
        ) : (
          <ul className="mt-3 max-h-72 space-y-0.5 overflow-y-auto">
            {list.map((f) => {
              const sel = picked.includes(f.id);
              return (
                <li key={f.id}>
                  <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => setPicked((l) => (sel ? l.filter((x) => x !== f.id) : [...l, f.id]))} aria-pressed={sel} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-raised">
                    <Avatar p={f} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{f.display_name}</span>
                      {f.note && <span className="block text-xs text-accent">{f.note}</span>}
                    </span>
                    <motion.span animate={{ scale: sel ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.3 }} className={cn("flex h-7 w-7 items-center justify-center rounded-full border-2", sel ? "border-accent bg-accent text-white" : "border-line text-transparent")}>
                      <Check size={14} aria-hidden />
                    </motion.span>
                  </motion.button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <motion.button type="button" whileTap={{ scale: 0.97 }} disabled={!picked.length || busy} onClick={invite} className="flex items-center justify-center gap-2 overflow-hidden rounded-full bg-accent py-3 text-sm font-semibold text-white disabled:opacity-50">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={String(sent)} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} className="flex items-center gap-2">
                {sent ? <Check size={16} aria-hidden /> : <Send size={15} aria-hidden />} {sent ? "Invited" : busy ? "Inviting…" : picked.length ? `Invite ${picked.length}` : "Pick friends"}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={shareLink} className="flex items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold">
            {copied ? <Check size={15} className="text-accent" aria-hidden /> : <Link2 size={15} aria-hidden />} {copied ? "Copied" : "Link"}
          </motion.button>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted">Anyone with the link can ask to join. Someone planning says yes.</p>
      </motion.div>
    </motion.div>
  );
}

/** Invited to someone's plan: join, or not. Joining an event's plan means going. */
export function InviteBanner({ planId, by, eventKey }: { planId: string; by: Face | null; eventKey: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function answer(join: boolean) {
    setBusy(true);
    const supabase = createClient();
    await supabase.rpc("answer_plan_invite", { p_plan: planId, p_join: join });
    if (join && eventKey) {
      const { data: e } = await supabase.from("upcoming_events").select("name, event_date, venue, city, country_code, category, url, image").eq("event_key", eventKey).maybeSingle();
      if (e) await supabase.from("event_interest").upsert({ event_key: eventKey, ...e, going: true }, { onConflict: "user_id,event_key" });
    }
    if (join) router.refresh();
    else router.replace("/plans");
  }
  return (
    <Rise className="mt-5 rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c] p-5 text-white shadow-lg">
      <div className="flex items-center gap-3">
        {by && <Avatar p={by} size={40} className="ring-white/40" />}
        <p className="font-serif text-xl leading-tight">{by ? `${by.display_name.split(" ")[0]} invited you to plan this together` : "You're invited to plan this together"}</p>
      </div>
      <p className="mt-2 text-sm text-white/90">Add ideas, vote, ask the group and shape the days.</p>
      <div className="mt-4 flex gap-2">
        <motion.button type="button" whileTap={{ scale: 0.95 }} disabled={busy} onClick={() => answer(true)} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#2b0b2e]">
          Join
        </motion.button>
        <button type="button" disabled={busy} onClick={() => answer(false)} className="rounded-full px-4 py-2.5 text-sm font-semibold text-white/90 hover:text-white">
          No thanks
        </button>
      </div>
    </Rise>
  );
}

/** People who asked to join with the link: anyone planning says yes or no. */
export function JoinRequests({ planId, people }: { planId: string; people: Face[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const shown = people.filter((p) => !gone.includes(p.id));
  if (!shown.length) return null;
  async function answer(id: string, yes: boolean) {
    setGone((g) => [...g, id]);
    await createClient().rpc("answer_plan_request", { p_plan: planId, p_user: id, p_yes: yes });
    router.refresh();
  }
  return (
    <div className="mt-5 space-y-2">
      <AnimatePresence>
        {shown.map((p) => (
          <motion.div key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="card flex items-center gap-3 px-3.5 py-3">
            <Avatar p={p} size={36} />
            <p className="min-w-0 flex-1 text-sm">
              <b className="font-semibold">{p.display_name}</b> <span className="text-muted">asks to plan with you</span>
            </p>
            <button type="button" onClick={() => answer(p.id, true)} className="rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-white">
              Add
            </button>
            <button type="button" onClick={() => answer(p.id, false)} aria-label={`Not now: ${p.display_name}`} className="rounded-full p-1.5 text-muted hover:text-ink">
              <X size={15} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** While others are planning too: what they change shows up by itself. */
export function LiveRefresh({ every = 25_000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, every);
    return () => clearInterval(t);
  }, [router, every]);
  return null;
}
