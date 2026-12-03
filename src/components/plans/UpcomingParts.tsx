"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Heart, MessageCircle, Send, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { savePrefill } from "@/lib/eventPrefill";
import { countryByCode } from "@/lib/countries";
import type { EventType } from "@/lib/types";
import { cn } from "@/lib/utils";

export type UpcomingLite = { event_key: string; name: string; event_date: string; venue: string; city: string; country_code: string | null; category: string; url: string | null; image: string | null };
export type Mine = { going: boolean; wants_company: boolean } | null;
type Face = { id: string; username: string; display_name: string; avatar_url: string | null };

const https = (u: string | null) => (u && u.startsWith("https://") ? u.slice(0, 1000) : null);

function interestRow(e: UpcomingLite) {
  return {
    event_key: e.event_key,
    name: e.name.slice(0, 200),
    event_date: e.event_date,
    venue: e.venue.slice(0, 200),
    city: e.city.slice(0, 100),
    country_code: e.country_code,
    category: e.category,
    url: https(e.url),
    image: https(e.image),
  };
}

/** Make or change your row for the event (going / up for company), or remove it. */
async function setMine(e: UpcomingLite, next: Mine, had: Mine) {
  const supabase = createClient();
  if (!next) return supabase.from("event_interest").delete().eq("event_key", e.event_key);
  if (!had) return supabase.from("event_interest").insert({ ...interestRow(e), ...next });
  return supabase.from("event_interest").update(next).eq("event_key", e.event_key);
}

function Avatar({ p, size = 28 }: { p: Face; size?: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-serif text-xs text-muted ring-2 ring-surface" style={{ width: size, height: size }}>
      {p.avatar_url ? <Image src={p.avatar_url} alt="" fill sizes={`${size * 2}px`} className="object-cover" /> : p.display_name.charAt(0)}
    </span>
  );
}

/** I'm going / ♥ Interested / Tickets, and "Going alone?" under it. */
export function GoingBar({ event, mine, signedIn, company, ticketsUrl }: { event: UpcomingLite; mine: Mine; signedIn: boolean; company: Face[]; ticketsUrl: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<Mine>(mine);
  const [busy, setBusy] = useState(false);

  async function change(next: Mine) {
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setBusy(true);
    const had = state;
    setState(next);
    const { error } = await setMine(event, next, had);
    if (error && error.code !== "23505") setState(had);
    setBusy(false);
    router.refresh();
  }

  const going = !!state?.going;
  const interested = !!state && !state.going;
  return (
    <>
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          disabled={busy}
          aria-pressed={going}
          onClick={() => change(going ? null : { going: true, wants_company: state?.wants_company ?? false })}
          className={cn("flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition", going ? "bg-accent text-white" : "border border-line hover:border-accent")}
        >
          <Check size={16} aria-hidden /> {going ? "I'm going" : "Going?"}
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={interested}
          onClick={() => change(interested ? null : { going: false, wants_company: state?.wants_company ?? false })}
          className={cn("flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition", interested ? "bg-accent-soft text-accent" : "border border-line hover:border-accent")}
        >
          <Heart size={15} className={cn(interested && "fill-accent")} aria-hidden /> Interested
        </button>
        {ticketsUrl && (
          <a href={ticketsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-full border border-line px-4 py-2.5 text-sm font-semibold hover:border-accent">
            Tickets
          </a>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-accent/30 bg-accent-soft p-4">
        <p className="flex items-center gap-2 font-serif text-lg">
          <Users size={17} className="text-accent" aria-hidden /> Going alone?
        </p>
        <p className="mt-1 text-sm text-muted">Say you&rsquo;re up for company. Only people going or interested see it.</p>
        {state && company.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {company.slice(0, 8).map((p) => (
              <li key={p.id}>
                <Link href={`/u/${p.username}`} className="flex items-center gap-1.5 rounded-full bg-surface py-1 pl-1 pr-3 text-xs font-semibold shadow-sm hover:text-accent">
                  <Avatar p={p} size={24} /> {p.display_name.split(" ")[0]}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!state && company.length > 0 && <p className="mt-2 text-xs text-muted">{company.length === 1 ? "Someone is" : `${company.length} people are`} looking for company. Say you&rsquo;re going to see who.</p>}
        <button
          type="button"
          disabled={busy}
          aria-pressed={!!state?.wants_company}
          onClick={() => change({ going: state?.going ?? true, wants_company: !state?.wants_company })}
          className={cn("mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold", state?.wants_company ? "bg-accent text-white" : "bg-ink text-surface")}
        >
          {state?.wants_company ? (
            <>
              <Check size={13} aria-hidden /> You&rsquo;re up for company
            </>
          ) : (
            "I'm up for company"
          )}
        </button>
      </div>
    </>
  );
}

export type Post = { id: string; parent_id: string | null; body: string; created_at: string; user: Face };

function ago(iso: string): string {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Talk among the people going: posts, one level of replies. */
export function Talk({ eventKey, posts, me, signedIn }: { eventKey: string; posts: Post[]; me: string | null; signedIn: boolean }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());

  async function send(text: string, parent: string | null) {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    const { error } = await createClient().from("upcoming_event_posts").insert({ event_key: eventKey, body: t.slice(0, 1000), parent_id: parent });
    setBusy(false);
    if (error) return;
    if (parent) {
      setReply("");
      setReplyTo(null);
      setOpen((s) => new Set([...s, parent]));
    } else setBody("");
    router.refresh();
  }

  async function remove(id: string) {
    await createClient().from("upcoming_event_posts").delete().eq("id", id);
    router.refresh();
  }

  if (!signedIn) {
    return (
      <Link href="/sign-in" className="card block px-4 py-3.5 text-sm text-muted hover:border-accent">
        Sign in to talk with the people going.
      </Link>
    );
  }

  const top = posts.filter((p) => !p.parent_id);
  const repliesOf = (id: string) => posts.filter((p) => p.parent_id === id);

  const Row = ({ p, small }: { p: Post; small?: boolean }) => (
    <div className={cn("flex gap-2.5", small && "mt-2.5")}>
      <Link href={`/u/${p.user.username}`}>
        <Avatar p={p.user} size={small ? 24 : 30} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-xs">
          <Link href={`/u/${p.user.username}`} className="font-semibold hover:text-accent">
            {p.user.display_name}
          </Link>{" "}
          <span className="text-muted">{ago(p.created_at)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-line break-words text-sm leading-relaxed">{p.body}</p>
      </div>
      {p.user.id === me && (
        <button type="button" onClick={() => remove(p.id)} aria-label="Delete" className="self-start p-1 text-muted/60 hover:text-ink">
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(body, null);
        }}
        className="flex items-center gap-2"
      >
        <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Ask the people going…" className="field flex-1 !rounded-full" aria-label="Write to the people going" />
        <button type="submit" disabled={busy || !body.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-40">
          <Send size={16} />
        </button>
      </form>
      {top.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No one has said anything yet. Coming from far, looking for a ride, wondering about the seats? Ask here.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {top.map((p) => {
            const replies = repliesOf(p.id);
            const shown = open.has(p.id) ? replies : replies.slice(-1);
            return (
              <li key={p.id} className="card px-3.5 py-3">
                <Row p={p} />
                {replies.length > shown.length && (
                  <button type="button" onClick={() => setOpen((s) => new Set([...s, p.id]))} className="ml-10 mt-2 text-xs font-semibold text-accent">
                    See all {replies.length} replies
                  </button>
                )}
                <div className="ml-10">
                  {shown.map((r) => (
                    <Row key={r.id} p={r} small />
                  ))}
                </div>
                {replyTo === p.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(reply, p.id);
                    }}
                    className="ml-10 mt-2.5 flex gap-2"
                  >
                    <input autoFocus value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1000} placeholder="Reply…" className="field flex-1 !py-2 text-sm" aria-label="Reply" />
                    <button type="submit" disabled={busy || !reply.trim()} className="text-xs font-semibold text-accent disabled:opacity-40">
                      Send
                    </button>
                  </form>
                ) : (
                  <button type="button" onClick={() => setReplyTo(p.id)} className="ml-10 mt-2 flex items-center gap-1 text-xs text-muted hover:text-ink">
                    <MessageCircle size={12} aria-hidden /> Reply
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const FIELDS = [
  ["doors", "Doors"],
  ["start", "Starts"],
  ["bags", "Bags"],
  ["bottles", "Water bottles"],
  ["getting_there", "Getting there"],
  ["rules", "House rules"],
  ["other", "Also good to know"],
] as const;

/** Admins write Good to know on the organiser's behalf. */
export function InfoEditor({ eventKey, info }: { eventKey: string; info: Record<string, string | undefined> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, info[k] ?? ""])));
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-xs font-semibold text-accent">
        Edit Good to know (admin)
      </button>
    );
  return (
    <form
      className="card mt-3 space-y-2.5 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await fetch(`/api/upcoming/${encodeURIComponent(eventKey)}/info`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
        setBusy(false);
        setOpen(false);
        router.refresh();
      }}
    >
      {FIELDS.map(([k, label]) => (
        <label key={k} className="block">
          <span className="text-xs font-semibold">{label}</span>
          <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={600} className="field mt-1 text-sm" />
        </label>
      ))}
      <div className="flex gap-3 pt-1">
        <button type="submit" disabled={busy} className="btn-accent !py-2 text-sm">
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted">
          Cancel
        </button>
      </div>
    </form>
  );
}

const TYPE_OF: Record<string, EventType> = { music: "concert", festival: "festival", sport: "sport", conference: "conference", arts: "other", other: "other" };

/** After the event: add it to your events, with the listing's facts filled in. */
export function WereYouThere({ event }: { event: UpcomingLite }) {
  const router = useRouter();
  return (
    <div className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c] p-5 text-white shadow-lg">
      <p className="font-serif text-2xl leading-tight">Were you there?</p>
      <p className="mt-1.5 text-sm text-white/90">Add your photos and videos so you never forget it.</p>
      <button
        type="button"
        onClick={() => {
          savePrefill({
            title: event.name,
            event_type: TYPE_OF[event.category] ?? "other",
            event_date: event.event_date,
            venue: event.venue,
            city: event.city,
            country_code: event.country_code ?? "",
            country_name: event.country_code ? (countryByCode(event.country_code)?.name ?? "") : "",
            spotify_artist_id: null,
            spotify_artist_name: null,
            spotify_artist_image: null,
          });
          router.push("/events/new?from=there");
        }}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#2b0b2e]"
      >
        <Camera size={16} aria-hidden /> Add it to my events
      </button>
    </div>
  );
}

/** Make the event a plan: a checklist, food near the venue, your own list. */
export function PlanItButton({ event, planId }: { event: UpcomingLite & { start_time?: string | null }; planId: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (planId)
    return (
      <Link href={`/plans/${planId}`} className="card mt-3 flex items-center justify-between px-4 py-3 text-sm hover:border-accent">
        <span>
          <b className="font-semibold">It&rsquo;s in your plans.</b> <span className="text-muted">Checklist, food nearby, your list</span>
        </span>
        <span className="font-semibold text-accent">Open →</span>
      </Link>
    );
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await fetch("/api/plans/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listing: { key: event.event_key, name: event.name, date: event.event_date, time: event.start_time ?? null, venue: event.venue, city: event.city, countryCode: event.country_code, category: event.category, url: event.url, image: event.image } }),
        })
          .then((x) => x.json())
          .catch(() => ({}));
        if (r.id) router.push(`/plans/${r.id}`);
        else setBusy(false);
      }}
      className="card mt-3 flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:border-accent"
    >
      <span>
        <b className="font-semibold">Plan it</b> <span className="text-muted">Tickets, getting there, food nearby</span>
      </span>
      <span className="font-semibold text-accent">{busy ? "…" : "+"}</span>
    </button>
  );
}
