"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bell, Check, ChevronRight, Heart, Lock, Mail, MapPin, MessageCircle, Send, Share2, Sparkles, Users } from "lucide-react";
import { stockUrl } from "@/lib/stockPhotos";
import { cn } from "@/lib/utils";
import { LIVE_PHOTOS as P } from "./livePhotos";

// Design previews (interactive, not wired to data): a trip in progress,
// posted stop by stop from the day's photos, and the link family follow
// without the app. The trip is the one from the brief: Bologna → Verona →
// Innsbruck → Bolzano.

const spring = { type: "spring", stiffness: 420, damping: 30 } as const;
const img = (k: keyof typeof P, w = 400, ar = "1:1") => stockUrl(P[k].raw, w, ar, 70);

type Stop = { name: string; flag: string; day: string; x: number; y: number; photos: (keyof typeof P)[] };
const STOPS: Stop[] = [
  { name: "Bologna", flag: "🇮🇹", day: "Sat–Sun", x: 58, y: 246, photos: ["bologna1", "bologna2"] },
  { name: "Verona", flag: "🇮🇹", day: "Mon", x: 92, y: 178, photos: ["verona1", "arena", "verona2", "verona3", "garda"] },
  { name: "Innsbruck", flag: "🇦🇹", day: "Tue–Wed", x: 196, y: 58, photos: ["innsbruck1", "innsbruck2"] },
  { name: "Bolzano", flag: "🇮🇹", day: "Thu", x: 168, y: 120, photos: ["bolzano"] },
];

function Live({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-[#ff3b5c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white", className)}>
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
      </span>
      Live
    </span>
  );
}

/** The route on a little map of the Alps: stops so far solid, the rest dotted; the current one pulses. */
function RouteMap({ upTo, className, dark = false }: { upTo: number; className?: string; dark?: boolean }) {
  const pts = STOPS.map((s) => `${s.x},${s.y}`);
  const done = pts.slice(0, upTo + 1).join(" ");
  const ahead = pts.slice(upTo).join(" ");
  return (
    <div className={cn("relative overflow-hidden rounded-3xl", dark ? "bg-[#1d0a22]" : "bg-[#eef3ef]", className)}>
      <svg viewBox="0 0 260 290" className="absolute inset-0 h-full w-full" aria-hidden>
        {/* the Alps, Lake Garda, a border */}
        <path d="M0 40 C60 70 120 20 180 50 S 260 30 260 30 L260 0 L0 0Z" fill={dark ? "#2a1230" : "#dfe8e1"} />
        <path d="M0 110 C50 90 110 140 170 100 S 240 120 260 95 L260 40 C200 70 120 40 60 80 S 0 70 0 70Z" fill={dark ? "#24102a" : "#e6ede7"} />
        <path d="M70 160 c8-18 22-26 26-10 4 14-4 34-14 40-10 6-16-14-12-30Z" fill={dark ? "#123247" : "#b9dcef"} />
        <path d="M0 96 C70 104 140 84 260 92" stroke={dark ? "#ffffff22" : "#00000018"} strokeDasharray="3 4" fill="none" />
        <motion.polyline points={done} fill="none" stroke="#FA51A2" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: "easeInOut" }} />
        <polyline points={ahead} fill="none" stroke={dark ? "#ffffff55" : "#2b0b2e55"} strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      </svg>
      {STOPS.map((s, i) => (
        <motion.div
          key={s.name}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${(s.x / 260) * 100}%`, top: `${(s.y / 290) * 100}%` }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ ...spring, delay: 0.2 + i * 0.25 }}
        >
          <span className={cn("relative flex h-5 w-5 items-center justify-center rounded-full border-2 text-[9px] font-bold", i < upTo ? "border-white bg-[#FA51A2] text-white" : i === upTo ? "border-white bg-[#FB7822] text-white" : "border-dashed border-current bg-transparent", dark ? "text-white/70" : "text-[#2b0b2e]/50")}>
            {i === upTo && <span className="absolute inset-0 animate-ping rounded-full bg-[#FB7822]/60" />}
            <span className="relative">{i <= upTo ? i + 1 : ""}</span>
          </span>
          <span className={cn("absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold", dark ? "text-white/85" : "text-[#2b0b2e]/80")}>{s.name}</span>
        </motion.div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. It knows where you are                                           */
/* ------------------------------------------------------------------ */

export function HereNowScreen() {
  const [day, setDay] = useState(1); // 1 = Verona, 2 = Innsbruck
  const s = STOPS[day];
  return (
    <div className="min-h-full bg-canvas px-4 pb-10 pt-5">
      <p className="text-sm font-semibold">My World</p>
      <AnimatePresence mode="wait">
        <motion.div key={day} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={spring} className="mt-3 overflow-hidden rounded-[28px] bg-[#2b0b2e] text-white shadow-xl">
          <div className="relative h-44">
            <Image src={img(s.photos[0], 700, "16:10")} alt="" fill unoptimized sizes="360px" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2b0b2e] via-black/10 to-black/30" />
            <div className="absolute left-3 top-3 flex items-center gap-2">
              <Live />
              <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold backdrop-blur">Day {day + 2} · Italy & Austria</span>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
              <p className="text-[11px] text-white/75">{day === 2 ? "New country! You crossed into Austria" : "You arrived from Bologna this morning"}</p>
              <p className="font-serif text-3xl leading-none">
                You&rsquo;re in {s.name} {s.flag}
              </p>
            </div>
          </div>
          <div className="px-4 pb-4 pt-3">
            <p className="text-xs text-white/65">{s.photos.length * 7} photos here today · the best ones are picked</p>
            <div className="mt-2 flex gap-1.5">
              {s.photos.slice(0, 4).map((k, i) => (
                <motion.span key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08 }} className="relative h-14 w-14 overflow-hidden rounded-xl">
                  <Image src={img(k, 160)} alt="" fill unoptimized sizes="56px" className="object-cover" />
                </motion.span>
              ))}
              <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/10 text-xs font-semibold">+{s.photos.length * 7 - 4}</span>
            </div>
            <motion.button type="button" whileTap={{ scale: 0.97 }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FA51A2] to-[#FB7822] py-3 text-sm font-semibold">
              Post {s.name} <ArrowRight size={15} aria-hidden />
            </motion.button>
            <p className="mt-2 text-center text-[11px] text-white/50">To your trip, and to the family link</p>
          </div>
        </motion.div>
      </AnimatePresence>
      <button type="button" onClick={() => setDay((d) => (d === 1 ? 2 : 1))} className="mx-auto mt-4 flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">
        {day === 1 ? "Try: the next day →" : "← Back to Verona"}
      </button>
      <div className="mt-5 space-y-2 opacity-60" aria-hidden>
        <div className="h-16 rounded-2xl bg-raised" />
        <div className="h-16 rounded-2xl bg-raised" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Post a stop in one tap                                           */
/* ------------------------------------------------------------------ */

export function PostStopScreen() {
  const all = STOPS[1].photos;
  const [on, setOn] = useState<string[]>(all.slice(0, 4));
  const [who, setWho] = useState({ family: true, followers: true });
  return (
    <div className="min-h-full bg-canvas px-4 pb-10 pt-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted">Cancel</p>
        <Live />
      </div>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Stop 2 · Day 3</p>
      <p className="mt-0.5 font-serif text-3xl leading-tight">Verona 🇮🇹</p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <MapPin size={12} aria-hidden /> From Bologna · 2 h by train · found from your photos
      </p>

      <p className="mt-4 text-xs font-semibold">Today&rsquo;s best, picked from 35</p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {all.map((k) => {
          const sel = on.includes(k);
          return (
            <motion.button key={k} type="button" whileTap={{ scale: 0.94 }} onClick={() => setOn((l) => (sel ? l.filter((x) => x !== k) : [...l, k]))} className="relative aspect-square overflow-hidden rounded-xl">
              <Image src={img(k, 240)} alt="" fill unoptimized sizes="110px" className={cn("object-cover transition", !sel && "opacity-40 grayscale")} />
              <motion.span animate={{ scale: sel ? 1 : 0.6, opacity: sel ? 1 : 0.7 }} transition={spring} className={cn("absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white", sel ? "bg-[#FA51A2]" : "bg-black/30")}>
                {sel && <Check size={11} className="text-white" aria-hidden />}
              </motion.span>
            </motion.button>
          );
        })}
        <span className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted">All 35</span>
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-surface px-3.5 py-3 text-sm text-muted">The Arena at sunset, then the best gelato of my life 🍦</div>

      <p className="mt-4 text-xs font-semibold">Who sees it</p>
      <div className="mt-2 space-y-1.5">
        {(
          [
            ["family", Heart, "Family link", "Mum, Dad and Liis · no app needed"],
            ["followers", Users, "Your followers", "In their feed, on your trip"],
          ] as const
        ).map(([k, I, t, d]) => (
          <button key={k} type="button" onClick={() => setWho((w) => ({ ...w, [k]: !w[k] }))} className="flex w-full items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-left">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-accent">
              <I size={15} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-[11px] text-muted">{d}</span>
            </span>
            <span className={cn("relative h-6 w-10 rounded-full transition-colors", who[k] ? "bg-[#FA51A2]" : "bg-line")}>
              <motion.span layout transition={spring} className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", who[k] ? "right-0.5" : "left-0.5")} />
            </span>
          </button>
        ))}
      </div>
      <motion.button type="button" whileTap={{ scale: 0.97 }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FA51A2] to-[#FB7822] py-3 text-sm font-semibold text-white">
        <Send size={15} aria-hidden /> Post Verona · {on.length} photos
      </motion.button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Your trip so far (like a finished run)                           */
/* ------------------------------------------------------------------ */

export function TripSoFarScreen() {
  const [sent, setSent] = useState(false);
  return (
    <div className="min-h-full bg-canvas pb-10">
      <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.1 }} className="mx-4 mt-4 flex items-center gap-2 rounded-2xl bg-[#2b0b2e] px-3.5 py-2.5 text-white">
        <Sparkles size={15} className="text-[#FB7822]" aria-hidden />
        <span className="text-sm font-semibold">Verona is posted</span>
        <span className="ml-auto text-[11px] text-white/60">Mum saw it</span>
      </motion.div>
      <div className="px-4">
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Italy & Austria · Day 3 of 7</p>
        <p className="font-serif text-3xl leading-tight">Your trip so far</p>
        <RouteMap upTo={1} className="mt-3 h-60" />
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[
            ["2", "stops"],
            ["148", "km"],
            ["61", "photos"],
            ["1", "country"],
          ].map(([n, l]) => (
            <div key={l} className="rounded-2xl bg-surface py-2.5">
              <p className="font-serif text-xl leading-none">{n}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-muted">{l}</p>
            </div>
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {STOPS.slice(0, 2)
            .reverse()
            .map((s, i) => (
              <li key={s.name} className="flex items-center gap-3 rounded-2xl bg-surface p-2 pr-3">
                <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  <Image src={img(s.photos[0], 160)} alt="" fill unoptimized sizes="56px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {s.name} {s.flag}
                  </span>
                  <span className="block text-[11px] text-muted">
                    {s.day} · {s.photos.length} photos{i === 0 ? " · 3 ❤️ from family" : ""}
                  </span>
                </span>
                <ChevronRight size={16} className="text-muted" aria-hidden />
              </li>
            ))}
          <li className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-sm text-muted">
            <MapPin size={15} aria-hidden /> Next: Innsbruck 🇦🇹 · it adds itself when you get there
          </li>
        </ul>
        <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => setSent(true)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-sm font-semibold text-white">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(sent)} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="flex items-center gap-2">
              {sent ? <Check size={16} aria-hidden /> : <MessageCircle size={16} aria-hidden />} {sent ? "Sent to the family group" : "Send to family on WhatsApp"}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <p className="mt-2 text-center text-[11px] text-muted">One link for the whole trip. It always shows where you are now.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. The family link (no app)                                         */
/* ------------------------------------------------------------------ */

export function FamilyLinkScreen() {
  const [hearts, setHearts] = useState<number[]>([]);
  const [follow, setFollow] = useState(false);
  function love() {
    setHearts((h) => [...h, Date.now()]);
  }
  useEffect(() => {
    if (!hearts.length) return;
    const t = setTimeout(() => setHearts((h) => h.slice(1)), 1600);
    return () => clearTimeout(t);
  }, [hearts]);
  return (
    <div className="min-h-full bg-[#f6f6f8] pb-10">
      {/* A phone browser, as family see it */}
      <div className="bg-[#f6f6f8] px-3 pb-2 pt-3">
        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[12px] text-[#555] shadow-sm">
          <Lock size={11} aria-hidden /> expandiax.com/live/mark-italy
        </div>
      </div>
      <div className="px-4">
        <div className="mt-2 flex items-center gap-3">
          <span className="relative h-11 w-11 overflow-hidden rounded-full">
            <Image src="/site/people/leo.jpg" alt="" fill sizes="88px" className="object-cover" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-[#14110d]">Mark&rsquo;s trip</p>
            <p className="text-[12px] text-[#666]">Italy & Austria · Day 3 of 7</p>
          </div>
          <Live />
        </div>
        <div className="mt-3 overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="relative h-56">
            <Image src={img("arena", 700, "4:3")} alt="" fill unoptimized sizes="360px" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <p className="text-[11px] font-semibold text-white/80">Now · 12 min ago</p>
              <p className="font-serif text-3xl leading-none">In Verona 🇮🇹</p>
            </div>
          </div>
          <div className="px-4 py-3">
            <p className="text-[14px] text-[#14110d]">The Arena at sunset, then the best gelato of my life 🍦</p>
            <div className="mt-2.5 flex gap-1.5">
              {(["verona1", "verona2", "verona3", "garda"] as const).map((k) => (
                <span key={k} className="relative h-16 flex-1 overflow-hidden rounded-xl">
                  <Image src={img(k, 160)} alt="" fill unoptimized sizes="80px" className="object-cover" />
                </span>
              ))}
            </div>
            <div className="relative mt-3">
              <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={love} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#ffeef5] py-2.5 text-sm font-semibold text-[#e0357f]">
                <Heart size={16} className="fill-[#e0357f]" aria-hidden /> Send love to Mark
              </motion.button>
              <AnimatePresence>
                {hearts.map((h, i) => (
                  <motion.span key={h} className="pointer-events-none absolute left-1/2 top-0 text-xl" initial={{ y: 0, x: (i % 3) * 14 - 14, opacity: 1, scale: 0.6 }} animate={{ y: -90, opacity: 0, scale: 1.2 }} exit={{ opacity: 0 }} transition={{ duration: 1.4, ease: "easeOut" }}>
                    ❤️
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <p className="mt-5 text-[12px] font-semibold uppercase tracking-wider text-[#888]">The trip so far</p>
        <RouteMap upTo={1} className="mt-2 h-44" />

        <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-[#14110d]">
            <Bell size={15} aria-hidden /> Get every new stop
          </p>
          <p className="mt-0.5 text-[12px] text-[#666]">No app, no account. Just a message when Mark posts.</p>
          <AnimatePresence mode="wait" initial={false}>
            {follow ? (
              <motion.p key="on" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 rounded-xl bg-[#eafaf0] px-3 py-2.5 text-[13px] font-semibold text-[#128c4a]">
                <Check size={15} aria-hidden /> You&rsquo;ll get Innsbruck when Mark posts it
              </motion.p>
            ) : (
              <motion.div key="off" className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setFollow(true)} className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-[13px] font-semibold text-white">
                  <MessageCircle size={14} aria-hidden /> WhatsApp
                </button>
                <button type="button" onClick={() => setFollow(true)} className="flex items-center justify-center gap-1.5 rounded-xl bg-[#14110d] py-2.5 text-[13px] font-semibold text-white">
                  <Mail size={14} aria-hidden /> Email
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className="mt-5 text-center text-[11px] text-[#999]">Shared with ExpandiaX · keep your own world of trips and events</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. The live postcard (for stories and groups)                       */
/* ------------------------------------------------------------------ */

export function PostcardScreen() {
  return (
    <div className="flex min-h-full flex-col bg-[#14051a] px-4 pb-8 pt-5 text-white">
      <p className="text-center text-xs text-white/60">Share Verona as a postcard</p>
      <motion.div initial={{ rotate: -3, y: 20, opacity: 0 }} animate={{ rotate: -1.5, y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.15 }} className="relative mx-auto mt-4 aspect-[9/14] w-full overflow-hidden rounded-[26px] shadow-2xl">
        <Image src={img("verona2", 700, "9:14")} alt="" fill unoptimized sizes="360px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80" />
        <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
          <Live />
          <Image src="/wordmark.svg" alt="ExpandiaX" width={1780} height={522} className="h-5 w-auto" />
        </div>
        <div className="absolute inset-x-4 bottom-4">
          <div className="h-28 overflow-hidden rounded-2xl bg-black/30 backdrop-blur-sm">
            <RouteMap upTo={1} dark className="h-full w-full !rounded-2xl !bg-transparent" />
          </div>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">Day 3 · stop 2</p>
          <p className="font-serif text-4xl leading-none">Verona</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              ["148", "km"],
              ["2", "stops"],
              ["61", "photos"],
            ].map(([n, l]) => (
              <div key={l} className="rounded-xl bg-white/12 py-1.5 backdrop-blur">
                <p className="font-serif text-lg leading-none">{n}</p>
                <p className="text-[9px] uppercase tracking-wider text-white/70">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-semibold">
        {["Stories", "WhatsApp", "More"].map((l, i) => (
          <span key={l} className={cn("flex items-center justify-center gap-1 rounded-full py-2.5", i === 0 ? "bg-gradient-to-r from-[#FA51A2] to-[#FB7822]" : "bg-white/10")}>
            {i === 2 ? <Share2 size={12} aria-hidden /> : null} {l}
          </span>
        ))}
      </div>
    </div>
  );
}

