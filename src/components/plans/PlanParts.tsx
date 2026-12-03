"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, ExternalLink, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { openChat, type ChatPerson } from "@/lib/chat";
import { cn } from "@/lib/utils";

/** Change the trip's dates and stops, or let the plan go. */
export function PlanActions({ planId, name, editable = false, owner = true }: { planId: string; name: string; editable?: boolean; owner?: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const supabase = createClient();
    if (owner) await supabase.from("trip_plans").delete().eq("id", planId);
    else {
      const { data } = await supabase.auth.getUser();
      if (data.user) await supabase.from("plan_members").delete().eq("plan_id", planId).eq("user_id", data.user.id);
    }
    router.replace("/plans");
    router.refresh();
  }

  return (
    <div className="mt-10 border-t border-line pt-5 text-sm">
      {asking ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted">{owner ? `Remove ${name} and its list for everyone planning it?` : `Leave ${name}? You can be invited again.`}</span>
          <button type="button" onClick={remove} disabled={busy} className="font-semibold text-red-600 dark:text-red-400">
            {busy ? "…" : owner ? "Remove" : "Leave"}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="text-muted hover:text-ink">
            Keep it
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-5 text-muted">
          {editable && (
            <Link href={`/plans/${planId}/edit`} className="inline-flex items-center gap-1.5 hover:text-ink">
              <Pencil size={14} aria-hidden /> Change dates or places
            </Link>
          )}
          <button type="button" onClick={() => setAsking(true)} className="inline-flex items-center gap-1.5 hover:text-ink">
            <Trash2 size={14} aria-hidden /> {owner ? "Remove plan" : "Leave plan"}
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

type Visit = { code: string; name: string; towns: { name: string; lat: number | null; lng: number | null }[] };

/**
 * The trip is over: make it a trip in their world, in each of its
 * countries (with these dates and its stops as the places), then go add
 * the photos (to the first country's).
 */
export function WelcomeHome({ plan, userId, placeName, visits, owner = true }: { plan: { id: string; start_date: string; end_date: string }; userId: string; placeName: string; visits: Visit[]; owner?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function addOne(v: Visit): Promise<string | null> {
    const supabase = createClient();
    await supabase.from("visited_countries").upsert({ user_id: userId, country_code: v.code, country_name: v.name }, { onConflict: "user_id,country_code", ignoreDuplicates: true });
    const { data: country } = await supabase.from("visited_countries").select("id").eq("user_id", userId).eq("country_code", v.code).maybeSingle();
    if (!country) return null;
    // The same trip already there (added another way): use it.
    const { data: same } = await supabase.from("country_visits").select("id").eq("visited_country_id", country.id).eq("visited_from", plan.start_date).eq("visited_to", plan.end_date).maybeSingle();
    if (same) return same.id as string;
    const { data: visit } = await supabase
      .from("country_visits")
      .insert({ visited_country_id: country.id, year: Number(plan.start_date.slice(0, 4)), visited_from: plan.start_date, visited_to: plan.end_date, date_precision: "day", kind: "trip", show_in_feed: v === visits[0] })
      .select("id")
      .single();
    const id = (visit?.id as string | undefined) ?? null;
    if (id && v.towns.length) {
      await supabase.from("country_cities").insert(v.towns.map((t, i) => ({ visited_country_id: country.id, country_visit_id: id, city_name: t.name.slice(0, 80), position: i, lat: t.lat, lng: t.lng })));
    }
    return id;
  }

  async function addTrip() {
    setBusy(true);
    setFailed(false);
    const ids: (string | null)[] = [];
    for (const v of visits) ids.push(await addOne(v));
    const first = ids[0];
    if (!first) {
      setBusy(false);
      setFailed(true);
      return;
    }
    // The owner's trip on the plan itself; a friend's on their own place in it.
    if (owner) await createClient().from("trip_plans").update({ became_visit_id: first, welcome_sent_at: new Date().toISOString() }).eq("id", plan.id);
    else await createClient().from("plan_members").update({ became_visit_id: first, welcome_sent_at: new Date().toISOString() }).eq("plan_id", plan.id).eq("user_id", userId);
    router.push(`/my-world/${visits[0].code.toLowerCase()}/visits/${first}`);
  }

  return (
    <div className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c] p-5 text-white shadow-lg">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">Welcome home</p>
      <p className="mt-1 font-serif text-2xl leading-tight">How was {placeName}?</p>
      <p className="mt-1.5 text-sm text-white/90">Add the trip to your world and pick your favourite photos while it&rsquo;s fresh.</p>
      <button type="button" onClick={addTrip} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#2b0b2e]">
        <Camera size={16} aria-hidden /> {busy ? "Adding…" : "Add my photos"}
      </button>
      {failed && <p className="mt-2 text-xs text-white/90">That didn&rsquo;t work. Try again in a moment.</p>}
    </div>
  );
}

type CheckItem = { key: "tickets" | "getting_there" | "stay"; title: string; detail: string; href: string | null; linkLabel: string };

/** An event's plan: tickets, getting there, where to stay. Tick them off; each opens where to do it. */
export function PlanChecklist({ planId, items, checklist }: { planId: string; items: CheckItem[]; checklist: Record<string, boolean | undefined> }) {
  const [done, setDone] = useState<Record<string, boolean | undefined>>(checklist);
  async function toggle(k: string) {
    const next = { ...done, [k]: !done[k] };
    setDone(next);
    await createClient().from("trip_plans").update({ checklist: next }).eq("id", planId);
  }
  return (
    <ul className="card mt-3 divide-y divide-line">
      {items.map((it) => {
        const on = !!done[it.key];
        return (
          <li key={it.key} className="flex items-center gap-3 px-3.5 py-3">
            <button
              type="button"
              onClick={() => toggle(it.key)}
              aria-pressed={on}
              aria-label={on ? `${it.title}: not done` : `${it.title}: done`}
              className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition", on ? "border-accent bg-accent text-white" : "border-line text-transparent hover:border-accent")}
            >
              <Check size={15} aria-hidden />
            </button>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm font-semibold", on && "text-muted line-through")}>{it.title}</span>
              <span className="block truncate text-xs text-muted">{it.detail}</span>
            </span>
            {it.href && (
              <a href={it.href} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold hover:border-accent hover:text-accent">
                {it.linkLabel} <ExternalLink size={11} aria-hidden />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
