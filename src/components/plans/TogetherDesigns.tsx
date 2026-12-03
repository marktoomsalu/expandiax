"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion, Reorder, useReducedMotion } from "framer-motion";
import { ArrowLeft, CalendarDays, Check, Copy, Heart, Landmark, Link2, MapPin, MessageCircle, Plus, Send, Sparkles, Ticket, UserPlus, UtensilsCrossed, Waves, X } from "lucide-react";
import photos from "@/data/countryPhotos.json";
import { stockUrl } from "@/lib/stockPhotos";
import { cn } from "@/lib/utils";

// Design previews (interactive, not wired to data): planning together.
// People are the homepage demo's AI-made faces; places are real, venues
// and artists made up.

const P = { you: "/site/people/sara.jpg", anna: "/site/people/anna.jpg", leo: "/site/people/leo.jpg", mia: "/site/people/mia.jpg", kai: "/site/people/kai.jpg", jonas: "/site/people/jonas.jpg" };
const GR = (photos as Record<string, { raw: string }[]>).GR;
const spring = { type: "spring", stiffness: 420, damping: 30 } as const;

function Face({ src, size = 28, className }: { src: string; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-full ring-2 ring-surface", className)} style={{ width: size, height: size }}>
      <Image src={src} alt="" fill sizes={`${size * 2}px`} className="object-cover" />
    </span>
  );
}

/** A little burst of dots when something is added: playful, quick, quiet. */
function Burst({ show }: { show: boolean }) {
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

/* ------------------------------------------------------------------ */
/* 1. Your next trip, together                                         */
/* ------------------------------------------------------------------ */

type Idea = { id: string; name: string; where: string; by: string; img: string; icon: typeof Landmark; votes: string[] };

const IDEAS: Idea[] = [
  { id: "acropolis", name: "A morning at the Acropolis", where: "Athens, on the way", by: P.anna, img: GR[2]?.raw ?? "", icon: Landmark, votes: [P.anna, P.leo] },
  { id: "plaka", name: "Plaka beach", where: "Naxos", by: P.leo, img: GR[1]?.raw ?? "", icon: Waves, votes: [P.leo] },
  { id: "limanaki", name: "Taverna To Limanaki", where: "Paros", by: P.you, img: GR[0]?.raw ?? "", icon: UtensilsCrossed, votes: [P.you, P.anna, P.leo] },
];

const STAGES = [
  ["ideas", "Ideas"],
  ["map", "Map"],
  ["days", "Day by day"],
] as const;

export function TogetherTripScreen() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<(typeof STAGES)[number][0]>("ideas");
  const [ideas, setIdeas] = useState(IDEAS);
  const [burst, setBurst] = useState<string | null>(null);

  function vote(id: string) {
    setIdeas((list) => list.map((i) => (i.id === id ? { ...i, votes: i.votes.includes(P.you) ? i.votes.filter((v) => v !== P.you) : [...i.votes, P.you] } : i)));
    setBurst(id);
    setTimeout(() => setBurst(null), 600);
  }

  return (
    <div className="pb-10">
      {/* Hero: the photo drifts slowly; who's coming sits on it */}
      <div className="relative h-[300px] overflow-hidden bg-[#2b0b2e]">
        <motion.div className="absolute inset-0" initial={{ scale: 1.12 }} animate={reduce ? { scale: 1.05 } : { scale: [1.12, 1.02] }} transition={{ duration: 14, ease: "easeOut" }}>
          <Image src="/site/photos/GR.jpg" alt="" fill sizes="400px" className="object-cover" priority />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#1b0a1d] via-black/10 to-black/30" aria-hidden />
        <ArrowLeft size={20} className="absolute left-4 top-4 text-white" aria-hidden />
        <motion.div className="absolute inset-x-0 bottom-0 px-5 pb-5 text-white" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff9a3c]" /> In 58 days
          </span>
          <h1 className="mt-2 font-serif text-[2.6rem] leading-[0.95]">Naxos and Paros</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
            <CalendarDays size={13} aria-hidden /> 12–19 Jun · 🇬🇷 Greece
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex">
              {[P.you, P.anna, P.leo].map((s, i) => (
                <motion.span key={s} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.35 + i * 0.08 }} className={i ? "-ml-2" : ""}>
                  <Face src={s} size={30} className="ring-[#1b0a1d]" />
                </motion.span>
              ))}
            </span>
            <span className="text-xs text-white/80">You, Anna and Leo</span>
            <motion.span whileTap={{ scale: 0.92 }} className="ml-auto inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#2b0b2e]">
              <UserPlus size={13} aria-hidden /> Invite
            </motion.span>
          </div>
        </motion.div>
      </div>

      {/* Stages: a sliding pill, content glides between them */}
      <div className="sticky top-0 z-10 bg-surface/90 px-5 pb-2 pt-3 backdrop-blur">
        <LayoutGroup>
          <div className="relative grid grid-cols-3 rounded-full bg-raised p-1 text-[13px] font-semibold">
            {STAGES.map(([k, l]) => (
              <button key={k} type="button" onClick={() => setStage(k)} className={cn("relative z-10 rounded-full py-2 transition-colors", stage === k ? "text-ink" : "text-muted")}>
                {stage === k && <motion.span layoutId="stage-pill" className="absolute inset-0 -z-10 rounded-full bg-surface shadow-sm" transition={spring} />}
                {l}
              </button>
            ))}
          </div>
        </LayoutGroup>
      </div>

      <div className="px-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: "easeOut" }}>
            {stage === "ideas" && (
              <>
                <p className="mt-3 text-xs text-muted">Everyone adds ideas. Tap ♥ for the ones you&rsquo;d go to.</p>
                <motion.ul layout className="mt-3 space-y-2.5">
                  {[...ideas]
                    .sort((a, b) => b.votes.length - a.votes.length)
                    .map((i) => {
                      const mine = i.votes.includes(P.you);
                      return (
                        <motion.li key={i.id} layout transition={spring} className="flex items-center gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-2 pr-3 shadow-sm">
                          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={stockUrl(i.img, 160, "1:1", 70)} alt="" className="h-full w-full object-cover" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{i.name}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                              <Face src={i.by} size={14} className="ring-0" /> {i.where}
                            </span>
                            <span className="mt-1.5 flex items-center gap-1">
                              {i.votes.map((v) => (
                                <motion.span key={v} layout initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>
                                  <Face src={v} size={16} className="-ml-1 ring-1 first:ml-0" />
                                </motion.span>
                              ))}
                            </span>
                          </span>
                          <motion.button type="button" whileTap={{ scale: 0.8 }} onClick={() => vote(i.id)} className={cn("relative flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-full", mine ? "bg-accent text-white" : "bg-raised text-muted")} aria-pressed={mine} aria-label={`Vote for ${i.name}`}>
                            <motion.span key={String(mine)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring}>
                              <Heart size={16} className={cn(mine && "fill-white")} />
                            </motion.span>
                            <Burst show={burst === i.id && mine} />
                          </motion.button>
                        </motion.li>
                      );
                    })}
                </motion.ul>
                <AddIdea onAdd={(name) => setIdeas((l) => [...l, { id: name, name, where: "Naxos", by: P.you, img: GR[0]?.raw ?? "", icon: MapPin, votes: [P.you] }])} />
              </>
            )}
            {stage === "map" && <TripMap />}
            {stage === "days" && <DayByDay />}
          </motion.div>
        </AnimatePresence>

        {/* Suggestions: full width, inside the layout, one swipe away */}
        <div className="mt-8 flex items-baseline justify-between">
          <h2 className="font-serif text-xl">Suggested for you</h2>
          <span className="text-[11px] text-muted">Swipe</span>
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2">
          {[
            ["See", "The Acropolis at opening time", GR[2]?.raw],
            ["Do", "Boat to the Small Cyclades", GR[1]?.raw],
            ["Eat", "Fish by the old port", GR[0]?.raw],
          ].map(([k, t, raw]) => (
            <SuggestionCard key={t} kind={k as string} title={t as string} raw={raw as string} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SuggestionCard({ kind, title, raw }: { kind: string; title: string; raw: string }) {
  const [added, setAdded] = useState(false);
  return (
    <motion.div whileHover={{ y: -4 }} whileTap={{ scale: 0.97 }} transition={spring} className="relative h-56 w-[78%] shrink-0 snap-start overflow-hidden rounded-3xl bg-[#2b0b2e] shadow-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stockUrl(raw, 520, "3:4", 75)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" aria-hidden />
      <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur">{kind}</span>
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
        <span className="font-serif text-xl leading-tight">{title}</span>
        <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={() => setAdded((a) => !a)} className={cn("relative flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold", added ? "bg-accent text-white" : "bg-white text-[#2b0b2e]")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(added)} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.15 }} className="flex items-center gap-1">
              {added ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />} {added ? "Added" : "Add"}
            </motion.span>
          </AnimatePresence>
          <Burst show={added} />
        </motion.button>
      </span>
    </motion.div>
  );
}

function AddIdea({ onAdd }: { onAdd: (name: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onAdd(v.trim());
        setV("");
      }}
      className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-line px-3 py-2"
    >
      <Plus size={16} className="text-accent" aria-hidden />
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Add an idea (try it)" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted" />
      <AnimatePresence>
        {v && (
          <motion.button type="submit" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">
            Add
          </motion.button>
        )}
      </AnimatePresence>
    </form>
  );
}

/** The trip on a map: the route draws itself from stop to stop, pins drop in. */
function TripMap() {
  const [open, setOpen] = useState<string | null>("Naxos");
  const pins = [
    { name: "Paros", x: 92, y: 150, note: "Ferry from Piraeus · 12–15 Jun" },
    { name: "Naxos", x: 210, y: 120, note: "4 nights · 5 ideas" },
    { name: "Koufonisia", x: 258, y: 196, note: "Day trip · Anna's idea" },
  ];
  return (
    <div className="mt-3">
      <div className="relative h-72 overflow-hidden rounded-3xl bg-gradient-to-br from-[#bfe3f2] to-[#8ccbe6] dark:from-[#0f2a3a] dark:to-[#0b1f2b]">
        <svg viewBox="0 0 320 288" className="absolute inset-0 h-full w-full" aria-hidden>
          {/* islands */}
          <path d="M60 130c10-22 42-30 58-14 14 14 6 40-14 48-22 8-52-12-44-34Z" fill="#f4ead7" />
          <path d="M182 88c18-14 52-8 60 14 8 22-6 54-30 58-26 4-50-20-48-42 1-12 8-22 18-30Z" fill="#f4ead7" />
          <path d="M246 186c8-8 24-6 28 4 4 10-4 22-16 22-12 0-20-14-12-26Z" fill="#f4ead7" />
          <path d="M20 40c14-10 40-6 46 8 4 12-10 22-26 20-16-2-30-16-20-28Z" fill="#f4ead7" opacity=".7" />
          <motion.path d="M92 150 C 130 110, 170 100, 210 120 S 250 170, 258 196" fill="none" stroke="#ff4f8b" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: "easeInOut", delay: 0.2 }} />
        </svg>
        {pins.map((p, i) => (
          <motion.button
            key={p.name}
            type="button"
            onClick={() => setOpen(p.name)}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ ...spring, delay: 0.3 + i * 0.35 }}
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ left: `${(p.x / 320) * 100}%`, top: `${(p.y / 288) * 100}%` }}
            aria-label={p.name}
          >
            <span className={cn("flex h-8 w-8 items-center justify-center rounded-full rounded-bl-none -rotate-45 shadow-lg transition-colors", open === p.name ? "bg-accent" : "bg-white")}>
              <span className={cn("rotate-45 text-[11px] font-bold", open === p.name ? "text-white" : "text-accent")}>{i + 1}</span>
            </span>
          </motion.button>
        ))}
        <AnimatePresence mode="wait">
          {open && (
            <motion.div key={open} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring} className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-2xl bg-surface/95 px-3.5 py-2.5 shadow-lg backdrop-blur">
              <MapPin size={16} className="text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{open}</span>
                <span className="block text-xs text-muted">{pins.find((p) => p.name === open)?.note}</span>
              </span>
              <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="text-muted">
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-2 text-center text-[11px] text-muted">Tap a stop. In the app this is a real map you can pinch and move.</p>
    </div>
  );
}

/** Day by day: drag ideas into an order; the days fill up as you plan. */
function DayByDay() {
  const days = ["Sat 12", "Sun 13", "Mon 14", "Tue 15"];
  const [day, setDay] = useState(0);
  const [items, setItems] = useState(["Ferry to Paros · 07:30", "Taverna To Limanaki", "Sunset walk in Naoussa"]);
  return (
    <div className="mt-3">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {days.map((d, i) => (
          <motion.button key={d} type="button" whileTap={{ scale: 0.94 }} onClick={() => setDay(i)} className={cn("relative shrink-0 rounded-2xl px-3.5 py-2 text-xs font-semibold", day === i ? "text-white" : "bg-raised text-muted")}>
            {day === i && <motion.span layoutId="day-pill" className="absolute inset-0 -z-0 rounded-2xl bg-gradient-to-br from-[#ff4f8b] to-[#ff9a3c]" transition={spring} />}
            <span className="relative">{d}</span>
          </motion.button>
        ))}
      </div>
      <Reorder.Group axis="y" values={items} onReorder={setItems} className="mt-3 space-y-2">
        {items.map((it, i) => (
          <Reorder.Item key={it} value={it} whileDrag={{ scale: 1.03, boxShadow: "0 12px 30px rgba(0,0,0,.15)" }} className="flex cursor-grab items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 active:cursor-grabbing">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">{i + 1}</span>
            <span className="flex-1 text-sm font-medium">{it}</span>
            <span className="flex flex-col gap-0.5 opacity-40" aria-hidden>
              <span className="h-0.5 w-4 rounded bg-ink" />
              <span className="h-0.5 w-4 rounded bg-ink" />
            </span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <p className="mt-2 text-center text-[11px] text-muted">Drag to reorder. Everyone planning sees the same days.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Invite friends                                                   */
/* ------------------------------------------------------------------ */

const FRIENDS = [
  { src: P.anna, name: "Anna", note: "Was in Greece in 2022" },
  { src: P.leo, name: "Leo", note: "Wants to go to Greece" },
  { src: P.mia, name: "Mia", note: "" },
  { src: P.kai, name: "Kai", note: "" },
  { src: P.jonas, name: "Jonas", note: "" },
];

export function InviteScreen() {
  const [picked, setPicked] = useState<string[]>([P.anna]);
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <div className="relative flex min-h-full flex-col justify-end bg-[#1b0a1d]">
      <Image src="/site/photos/GR.jpg" alt="" fill sizes="400px" className="object-cover opacity-40 blur-[2px]" />
      <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.1 }} className="relative rounded-t-[28px] bg-surface px-5 pb-8 pt-3 shadow-2xl">
        <span className="mx-auto block h-1.5 w-10 rounded-full bg-line" aria-hidden />
        <p className="mt-4 font-serif text-2xl leading-tight">Plan it together</p>
        <p className="mt-1 text-sm text-muted">Friends you invite can add ideas, vote and shape the days. Only them.</p>

        {/* Who's in: faces fly up as you pick them */}
        <div className="mt-4 flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-raised px-3 py-2">
          <Face src={P.you} size={30} />
          <AnimatePresence>
            {picked.map((s) => (
              <motion.span key={s} layout initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }} transition={spring}>
                <Face src={s} size={30} />
              </motion.span>
            ))}
          </AnimatePresence>
          <span className="ml-auto text-xs text-muted">{picked.length + 1} planning</span>
        </div>

        <ul className="mt-3 space-y-1">
          {FRIENDS.map((f) => {
            const on = picked.includes(f.src);
            return (
              <li key={f.name}>
                <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => setPicked((l) => (on ? l.filter((x) => x !== f.src) : [...l, f.src]))} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-raised">
                  <Face src={f.src} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{f.name}</span>
                    {f.note && <span className="block text-xs text-accent">{f.note}</span>}
                  </span>
                  <motion.span animate={{ scale: on ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.3 }} className={cn("flex h-7 w-7 items-center justify-center rounded-full border-2", on ? "border-accent bg-accent text-white" : "border-line text-transparent")}>
                    <Check size={14} aria-hidden />
                  </motion.span>
                </motion.button>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => setSent(true)} className="relative flex items-center justify-center gap-2 overflow-hidden rounded-full bg-accent py-3 text-sm font-semibold text-white">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={String(sent)} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} className="flex items-center gap-2">
                {sent ? <Check size={16} aria-hidden /> : <Send size={15} aria-hidden />} {sent ? "Invites sent" : `Invite ${picked.length || ""}`.trim()}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => setCopied(true)} className="flex items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold">
            {copied ? <Check size={15} className="text-accent" aria-hidden /> : <Link2 size={15} aria-hidden />} {copied ? "Copied" : "Link"}
          </motion.button>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-muted">
          <Copy size={11} aria-hidden /> Anyone with the link can ask to join. You say yes.
        </p>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Decide together                                                  */
/* ------------------------------------------------------------------ */

export function DecideScreen() {
  const [choice, setChoice] = useState<number | null>(null);
  const options = [
    { label: "Naxos Town, by the harbour", votes: [P.anna, P.leo] },
    { label: "Plaka, by the beach", votes: [P.mia] },
    { label: "Up in the hills, Halki", votes: [] as string[] },
  ];
  const total = options.reduce((n, o) => n + o.votes.length, 0) + (choice !== null ? 1 : 0);
  const feed = [
    [P.anna, "Anna", "added", "A morning at the Acropolis", "2 h"],
    [P.leo, "Leo", "voted for", "Plaka beach", "3 h"],
    [P.anna, "Anna", "moved", "Ferry to Paros to Saturday", "yesterday"],
  ];
  return (
    <div className="px-5 pb-10 pt-5">
      <div className="flex items-center gap-3">
        <ArrowLeft size={20} aria-hidden />
        <p className="text-sm font-semibold">Naxos and Paros</p>
        <span className="ml-auto flex">
          {[P.you, P.anna, P.leo, P.mia].map((s, i) => (
            <Face key={s} src={s} size={24} className={i ? "-ml-1.5" : ""} />
          ))}
        </span>
      </div>

      <div className="mt-5 rounded-3xl bg-gradient-to-br from-[#2b0b2e] to-[#4a1240] p-5 text-white shadow-lg">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
          <Sparkles size={12} aria-hidden /> Decide together
        </p>
        <p className="mt-1.5 font-serif text-2xl leading-tight">Where do we stay on Naxos?</p>
        <ul className="mt-4 space-y-2">
          {options.map((o, i) => {
            const n = o.votes.length + (choice === i ? 1 : 0);
            const pct = total ? Math.round((n / total) * 100) : 0;
            return (
              <li key={o.label}>
                <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => setChoice(i)} className={cn("relative w-full overflow-hidden rounded-2xl border px-3.5 py-3 text-left text-sm", choice === i ? "border-white" : "border-white/20")}>
                  <motion.span className="absolute inset-y-0 left-0 bg-white/15" initial={false} animate={{ width: choice !== null ? `${pct}%` : "0%" }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                  <span className="relative flex items-center gap-2">
                    <span className="flex-1 font-medium">{o.label}</span>
                    {choice !== null && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-semibold">
                        {pct}%
                      </motion.span>
                    )}
                    <span className="flex">
                      {[...o.votes, ...(choice === i ? [P.you] : [])].map((v) => (
                        <motion.span key={v} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>
                          <Face src={v} size={18} className="-ml-1 ring-[#2b0b2e]" />
                        </motion.span>
                      ))}
                    </span>
                  </span>
                </motion.button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-white/60">{choice === null ? "Tap to vote. Anna asked 2 h ago." : "Voted. Everyone sees the result as it changes."}</p>
      </div>

      <h2 className="mt-7 font-serif text-xl">What&rsquo;s new</h2>
      <ul className="mt-3 space-y-3">
        {feed.map(([src, name, verb, what, ago], i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.08 }} className="flex items-start gap-3">
            <Face src={src} size={32} />
            <p className="flex-1 text-sm leading-snug">
              <b className="font-semibold">{name}</b> <span className="text-muted">{verb}</span> {what}
              <span className="block text-[11px] text-muted">{ago}</span>
            </p>
          </motion.li>
        ))}
      </ul>
      <div className="mt-5 flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm text-muted">
        <MessageCircle size={15} aria-hidden /> Write to the group…
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. An event, together                                               */
/* ------------------------------------------------------------------ */

export function EventTogetherScreen() {
  const [mine, setMine] = useState(false);
  const people = [
    { src: P.mia, name: "Mia", tickets: true },
    { src: P.leo, name: "Leo", tickets: true },
    { src: P.you, name: "You", tickets: mine },
  ];
  return (
    <div className="pb-10">
      <div className="relative flex h-56 items-end overflow-hidden bg-[#14110d]">
        <motion.div className="absolute inset-0" initial={{ scale: 1.1 }} animate={{ scale: 1.02 }} transition={{ duration: 12, ease: "easeOut" }}>
          <Image src="/site/events/e02.jpg" alt="" fill sizes="400px" className="object-cover opacity-80" />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" aria-hidden />
        <div className="relative w-full px-5 pb-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">With Mia and Leo · in 3 weeks</p>
          <h1 className="mt-1 font-serif text-4xl leading-none">Velvet Coast</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
            <Ticket size={13} aria-hidden /> Harbour Arena, Tallinn · Sat 14 Mar
          </p>
        </div>
      </div>
      <div className="px-5">
        <h2 className="mt-5 font-serif text-xl">Tickets</h2>
        <ul className="mt-2.5 grid grid-cols-3 gap-2">
          {people.map((p) => (
            <li key={p.name} className="flex flex-col items-center rounded-2xl border border-line bg-surface px-2 py-3">
              <span className="relative">
                <Face src={p.src} size={42} />
                <AnimatePresence>
                  {p.tickets && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white ring-2 ring-surface">
                      <Check size={11} aria-hidden />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span className="mt-1.5 text-xs font-semibold">{p.name}</span>
              <span className="text-[10px] text-muted">{p.tickets ? "Has a ticket" : "Not yet"}</span>
            </li>
          ))}
        </ul>
        <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => setMine((m) => !m)} className={cn("mt-3 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold", mine ? "bg-raised text-ink" : "bg-accent text-white")}>
          {mine ? "Got it, thanks" : "I've got my ticket"}
        </motion.button>

        <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">Where do we meet?</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {[
              ["Kalamaja Kitchen", "18:00 · food first", 2],
              ["At the doors", "18:30", 1],
            ].map(([t, d, n]) => (
              <span key={t as string} className="rounded-xl bg-raised px-3 py-2.5">
                <span className="block text-xs font-semibold">{t as string}</span>
                <span className="block text-[11px] text-muted">{d as string}</span>
                <span className="mt-1 block text-[10px] font-semibold text-accent">{n as number} votes</span>
              </span>
            ))}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm text-muted">
          <MessageCircle size={15} aria-hidden /> Message Mia and Leo…
        </div>
      </div>
    </div>
  );
}
