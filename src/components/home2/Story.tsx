"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, RotateCcw } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { cn } from "@/lib/utils";
import { Phone } from "./Phone";
import { WorldScreen } from "./WorldScreen";
import { CountryScreen } from "./CountryScreen";
import { FriendsScreen } from "./FriendsScreen";
import { WorldConnect } from "./WorldConnect";
import { byCountry, FRIENDS } from "./FriendsMap";
import s from "./home2.module.css";

/* ------------------------------------------------------------------ */
/* The camera roll: real photos, trips and events                     */
/* ------------------------------------------------------------------ */

const ROLL = [
  "IS",
  "TH",
  "CU",
  "PE",
  "KE",
  "GR",
  "MX",
  "NZ",
  "CH",
  "MA",
  "VN",
  "AR",
  "ID",
  "CL",
  "TZ",
  "CA",
];
// Concerts, festivals, matches and races (public/site/events, from Unsplash).
const EVENTS = Array.from({ length: 16 }, (_, i) => `/site/events/e${String(i + 1).padStart(2, "0")}.jpg`);
// Desktop 8×4, phone 4×5; the scan finds them left to right. Every photo
// once, trips and events taking turns like a chessboard on either grid.
const TILES = (() => {
  const trips = ROLL.map((c) => `/site/photos/${c}.jpg`);
  const events = [...EVENTS];
  return Array.from({ length: 32 }, (_, i) => ({
    src: ((i % 4) + Math.floor(i / 4)) % 2 ? events.shift()! : trips.shift()!,
    col: i % 8,
    row: Math.floor(i / 8),
    i,
  }));
})();

/* What the scan brings back, in the order it finds them */
export const FOUND = [
  {
    icon: "IS",
    title: "Iceland",
    sub: "Jun 2023 · 214 photos",
    tag: "Trip",
    at: 0.16,
  },
  {
    icon: "🎵",
    photo: "/site/events/e02.jpg",
    title: "Velvet Coast",
    sub: "Live at Harbour Arena · Aug 2025",
    tag: "Concert",
    at: 0.3,
  },
  {
    icon: "PE",
    title: "Peru",
    sub: "Mar 2022 · 168 photos",
    tag: "Trip",
    at: 0.44,
  },
  {
    icon: "TH",
    title: "Thailand",
    sub: "Jan 2024 · 302 photos",
    tag: "Trip",
    at: 0.58,
  },
  {
    icon: "⚽",
    photo: "/site/events/e06.jpg",
    title: "Olympic Stadium",
    sub: "Helsinki · Jul 2025",
    tag: "Match",
    at: 0.72,
  },
  {
    icon: "MA",
    title: "Morocco",
    sub: "Oct 2021 · 96 photos",
    tag: "Trip",
    at: 0.86,
  },
];
const PHOTOS = 2481;
/** A found memory's picture: its own, or its country's; none for plain icons. */
const photoOf = (f: (typeof FOUND)[number]) => ("photo" in f ? f.photo : /^[A-Z]{2}$/.test(f.icon) ? `/site/photos/${f.icon}.jpg` : null);
const SCAN_MS = 4200;

/* ------------------------------------------------------------------ */
/* The four chapters                                                   */
/* ------------------------------------------------------------------ */

const CHAPTERS = [
  { video: null, glow: "#FA51A2" },
  { video: null, glow: "#FA51A2" },
  { video: null, glow: "#8b5cf6" },
  { video: "feed", glow: "#FB7822" },
] as const;

export function useSaveData() {
  const [save, setSave] = useState(false);
  useEffect(() => {
    const c = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    setSave(
      !!c?.saveData ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);
  return save;
}

/** The scan: four seconds once it starts (on load, or when `go` turns true). */
export function useScan(go = true) {
  const [p, setP] = useState(0); // scan progress, 0..1
  const [run, setRun] = useState(0);
  const line = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!go) return;
    let raf = 0;
    let start = 0;
    let last = -1;
    const tick = (t: number) => {
      if (!start) start = t + (run ? 200 : 700);
      const q = Math.min(1, Math.max(0, (t - start) / SCAN_MS));
      const e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      if (line.current) {
        line.current.style.transform = `translateX(${-5 + e * 110}vw)`;
        line.current.style.opacity = q > 0 && q < 1 ? "1" : "0";
      }
      if (count.current) count.current.textContent = Math.round(e * PHOTOS).toLocaleString("en-US");
      const step = Math.floor(e * 40) / 40;
      if (step !== last) {
        last = step;
        setP(step);
      }
      if (q < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, go]);

  const again = useCallback(() => {
    setP(0);
    setRun((r) => r + 1);
  }, []);

  return { p, again, line, count };
}

export function Story() {
  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(0);
  // Computers only: on a phone this whole story is hidden (MobileStory instead), so it shouldn't run or load anything.
  const [desk, setDesk] = useState(false);
  useEffect(() => setDesk(window.matchMedia("(min-width: 768px)").matches), []);
  const { p, again, line, count } = useScan(desk);
  const steps = useRef<(HTMLDivElement | null)[]>([]);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const lite = useSaveData();
  const [cols, setCols] = useState(8);
  useEffect(() => setCols(window.innerWidth < 768 ? 4 : 8), []);

  // Which chapter is in the middle of the screen.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const n = steps.current.indexOf(e.target as HTMLDivElement);
          if (n >= 0) {
            setActive(n);
            setReached((r) => Math.max(r, n + 1));
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    steps.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // Only the chapter on screen plays, from the start.
  useEffect(() => {
    videos.current.forEach((v, n) => {
      if (!v) return;
      if (n === active && !lite) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    });
  }, [active, lite, reached]);

  const shown = FOUND.filter((f) => p >= f.at);
  const done = p >= 1;

  return (
    <section
      className="relative hidden bg-[#361739] text-white md:block"
      aria-label="What ExpandiaX does"
    >
      {/* ---------- The stage: stays put while the chapters scroll past ---------- */}
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Light behind the phone, a different colour for each chapter */}
        {CHAPTERS.map((c, n) => (
          <div
            key={n}
            aria-hidden
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: active === n ? 1 : 0,
              background: `radial-gradient(60% 55% at 72% 50%, ${c.glow}33 0%, transparent 70%)`,
            }}
          />
        ))}

        {/* Chapter 1: the camera roll, being scanned */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 transition-opacity duration-700",
            active === 0 ? "opacity-100" : "opacity-0"
          )}
        >
          <div className="absolute -inset-x-[2%] -inset-y-[1%] grid grid-cols-4 grid-rows-5 gap-1.5 md:grid-cols-8 md:grid-rows-4 md:gap-2">
            {TILES.map((t) => {
              const x = (t.i % cols) / cols;
              const hit =
                p > 0 &&
                p >=
                  Math.min(0.98, x + 0.08 + ((t.row * 3 + t.col) % 4) * 0.02);
              return (
                <div
                  key={t.i}
                  className={cn(
                    "relative overflow-hidden rounded-lg md:rounded-xl",
                    t.i >= 20 && "hidden md:block"
                  )}
                >
                  <Image
                    src={t.src}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 13vw, 26vw"
                                        className={cn(
                      "object-cover transition-[filter] duration-500",
                      hit
                        ? "brightness-[0.62] saturate-100"
                        : "brightness-[0.3] saturate-[0.6]"
                    )}
                    style={{ objectPosition: `${(t.i * 37) % 100}% 50%` }}
                  />
                </div>
              );
            })}
          </div>
          <div
            ref={line}
            className="absolute inset-y-0 left-0 w-[3px] bg-[#FA51A2] opacity-0 shadow-[0_0_30px_8px_rgba(250,81,162,0.55)]"
          />
          {/* Room for the words: dark where they sit */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,#361739_0%,rgba(54,23,57,0.85)_38%,rgba(54,23,57,0.35)_70%,rgba(54,23,57,0.6)_100%)] md:bg-[linear-gradient(90deg,#361739_0%,rgba(54,23,57,0.92)_34%,rgba(54,23,57,0.25)_70%,rgba(54,23,57,0.55)_100%)]" />
        </div>

        {/* Phone: a little lower in the opening on a phone, under the headline */}
        <div className="absolute inset-0 mx-auto grid max-w-6xl px-5 md:grid-cols-2">
          <div className="hidden md:block" />
          <div className="relative flex items-start justify-center pt-[72px] md:items-center md:pt-0">
            <div
              className={cn(
                "relative transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]",
                active === 0
                  ? "translate-y-[min(46svh,400px)] md:translate-y-0"
                  : "translate-y-0"
              )}
            >
              <Extras active={active} />
              <Phone className="h-[50svh] max-h-[460px] md:h-[min(78vh,700px)] md:max-h-none [container-type:inline-size]">
                {/* Chapter 1 screen: what the scan finds, as it finds it */}
                <div
                  className={cn(
                    "absolute inset-0 transition-opacity duration-500",
                    active === 0 ? "opacity-100" : "opacity-0"
                  )}
                >
                  <DiscoverScreen shown={shown} done={done} countRef={count} onAgain={again} />
                </div>
                {/* Chapter 2 screen: a country in My World */}
                <div
                  className={cn(
                    "absolute inset-0 transition-opacity duration-500",
                    active === 1 ? "opacity-100" : "opacity-0"
                  )}
                >
                  {reached >= 1 && <CountryScreen on={active === 1} />}
                </div>
                {/* Chapter 3 screen: the friends map, drawn live */}
                <div className={cn("absolute inset-0 transition-opacity duration-500", active === 2 ? "opacity-100" : "opacity-0")}>
                  {reached >= 2 && <FriendsScreen on={active === 2} />}
                </div>
                {/* Chapters 2 and 4: the real app */}
                {CHAPTERS.map((c, n) =>
                  c.video ? (
                    <div
                      key={n}
                      className={cn(
                        "absolute inset-0 bg-[#2b0b2e] transition-opacity duration-500",
                        active === n ? "opacity-100" : "opacity-0"
                      )}
                    >
                      <video
                        ref={(el) => {
                          videos.current[n] = el;
                        }}
                        src={
                          !lite && reached >= n
                            ? `/site/${c.video}.mp4`
                            : undefined
                        }
                        poster={
                          desk && reached >= n - 1 ? `/site/${c.video}.jpg` : undefined
                        }
                        muted
                        playsInline
                        loop
                        preload="none"
                        className="h-full w-full object-cover object-top pt-[11cqw]"
                        aria-hidden
                      />
                    </div>
                  ) : null
                )}
              </Phone>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- The chapters, scrolling over the stage ---------- */}
      <div className="relative z-10 -mt-[100svh]">
        {/* 1. Rediscover */}
        <div
          ref={(el) => {
            steps.current[0] = el;
          }}
          data-slide
          className="relative mx-auto flex min-h-[100svh] max-w-6xl items-start px-5 pt-24 md:items-center md:pt-0"
        >
          <div className="max-w-xl md:pr-10">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#ffd1e8]/75">
              A new way to remember
            </p>
            <h1 className="mt-3 whitespace-nowrap font-serif text-[2.4rem] leading-[1.08] tracking-tight md:text-[2.8rem]">
              Your memories deserve
              <br />
              more than a camera roll.
              <br />
              <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text pr-1 italic text-transparent">
                Rediscover them in seconds.
              </span>
            </h1>
            <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-white/75 md:mt-6 md:text-lg">
              Automatically discover your past trips, concerts, festivals and
              other experiences from your photos. Build your personal world map,
              explore where your friends have been and find inspiration for your
              next adventures.
            </p>
            <div className="mt-5 md:mt-8">
              <StoreBadges height={46} />
              <Link
                href="/start"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 underline-offset-4 hover:text-white hover:underline"
              >
                Explore the web app &rarr;
              </Link>
              <p className="mt-2 text-xs text-white/50">
                Free to explore. No ads. No subscriptions.
              </p>
            </div>
          </div>
        </div>

        <Chapter
          refFn={(el) => {
            steps.current[1] = el;
          }}
          eyebrow="Your memories"
          title="Every experience"
          accent="has a story worth keeping."
        >
          Remember more than just where you&rsquo;ve been. Keep the places,
          people, music and little details that made each experience yours,
          beautifully organised and ready to revisit at any time.
        </Chapter>

        <Chapter
          refFn={(el) => {
            steps.current[2] = el;
          }}
          eyebrow="The experience network"
          title="The best travel guides might"
          accent="already be your friends."
          link={{ href: "#friends-map", label: "Explore the friends map" }}
        >
          See where your friends have travelled, discover their favourite
          places and ask for recommendations from people you trust. Met someone
          new? Use World Connect to instantly discover which parts of the world
          you&rsquo;ve both explored.
        </Chapter>

        <Chapter
          refFn={(el) => {
            steps.current[3] = el;
          }}
          eyebrow="Get inspired"
          title="Your next favourite memory"
          accent="hasn’t happened yet."
        >
          Get inspired by other people&rsquo;s experiences. Discover new
          destinations and events, connect with people who share your interests
          and find stays, flights and things to do for your next adventure.
        </Chapter>
      </div>
    </section>
  );
}

function Chapter({
  refFn,
  eyebrow,
  title,
  accent,
  link,
  children,
}: {
  refFn: (el: HTMLDivElement | null) => void;
  eyebrow: string;
  title: string;
  accent: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div
      ref={refFn}
      data-slide
      className="mx-auto flex min-h-[100svh] max-w-6xl items-end px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:items-center md:px-5 md:pb-0"
    >
      <div className="relative z-30 max-w-md rounded-[28px] bg-[#361739]/85 p-5 backdrop-blur-xl md:max-w-[34rem] md:bg-transparent md:p-0 md:backdrop-blur-none">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#ffd1e8]/75">
          {eyebrow}
        </p>
        <h2 className="mt-3 font-serif text-[2.1rem] leading-[1.06] md:whitespace-nowrap md:text-[2.55rem]">
          {title}
          <br />
          <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text pr-1 italic text-transparent">
            {accent}
          </span>
        </h2>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75 md:mt-5 md:text-lg">
          {children}
        </p>
        {link && (
          <a
            href={link.href}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#ffd1e8] hover:text-white md:mt-6"
          >
            {link.label} <ArrowDown size={15} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The phone screen while the scan runs: it looks like the app's own    */
/* ------------------------------------------------------------------ */

/**
 * The opening phone: the scan finds the memories, then "Save my world" is
 * pressed and the screen becomes My World, the globe with every country lit.
 */
export function DiscoverScreen({
  shown,
  done,
  countRef,
  onAgain,
  lite = false,
}: {
  shown: typeof FOUND;
  done: boolean;
  countRef: React.RefObject<HTMLSpanElement>;
  onAgain: () => void;
  lite?: boolean;
}) {
  const [saved, setSaved] = useState(false);
  const [press, setPress] = useState(false);
  useEffect(() => {
    if (!done) {
      setSaved(false);
      setPress(false);
      return;
    }
    // A moment to read what was found, then the button is pressed.
    const a = setTimeout(() => setPress(true), 2200);
    const b = setTimeout(() => setSaved(true), 2550);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [done]);
  return (
    <>
      <div className={cn("absolute inset-0 transition-all duration-500", saved ? "pointer-events-none -translate-y-3 opacity-0" : "opacity-100")}>
        <ScanScreen shown={shown} done={done} countRef={countRef} onAgain={onAgain} onSave={() => setSaved(true)} pressing={press} />
      </div>
      <div className={cn("absolute inset-0 transition-all duration-700", saved ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")}>
        {saved && <WorldScreen onAgain={onAgain} lite={lite} />}
      </div>
    </>
  );
}

export function ScanScreen({
  shown,
  done,
  countRef,
  onAgain,
  onSave,
  pressing,
}: {
  shown: typeof FOUND;
  done: boolean;
  countRef: React.RefObject<HTMLSpanElement>;
  onAgain: () => void;
  onSave?: () => void;
  pressing?: boolean;
}) {
  const trips = shown.filter((f) => f.tag === "Trip").length;
  return (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#ffd1e8_0%,#fde6f0_22%,#fbf5f0_48%)] px-[6cqw] pt-[17cqw] text-[#2b0b2e]">
      <p className="text-[2.6cqw] font-bold uppercase tracking-[0.2em] text-[#2b0b2e]/55">
        From my photos
      </p>
      <p className="mt-[1.5cqw] font-serif text-[7cqw] leading-[1.1]">
        {done ? (
          <>
            We found{" "}
            <span className="italic text-[#FA51A2]">
              {shown.length} memories.
            </span>
          </>
        ) : (
          <>
            Looking through{" "}
            <span className="italic text-[#FA51A2]">your photos…</span>
          </>
        )}
      </p>
      <p className="mt-[1.5cqw] text-[3.1cqw] text-[#2b0b2e]/60">
        <span
          ref={countRef}
          className="font-semibold tabular-nums text-[#2b0b2e]"
        >
          0
        </span>{" "}
        photos · {done ? `${trips} trips · ${shown.length - trips} events` : `${trips} ${trips === 1 ? "trip" : "trips"} so far`}
      </p>
      {/* progress */}
      <div className="mt-[3cqw] h-[1.1cqw] overflow-hidden rounded-full bg-[#2b0b2e]/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#FA51A2] to-[#FB7822] transition-[width] duration-150"
          style={{ width: `${(shown.length / FOUND.length) * 100}%` }}
        />
      </div>

      <ul className="mt-[4cqw] space-y-[2.2cqw]">
        {shown.map((f) => (
          <li
            key={f.title}
            className={cn(
              s.found,
              "flex items-center gap-[3cqw] rounded-[3.6cqw] bg-white p-[2cqw] shadow-[0_6px_18px_-10px_rgba(43,11,46,0.35)]"
            )}
          >
            <span className="relative flex h-[11cqw] w-[11cqw] shrink-0 items-center justify-center overflow-hidden rounded-[2.6cqw] bg-gradient-to-br from-[#2b0b2e] to-[#4a1450] text-[5cqw]">
              {photoOf(f) ? (
                <Image
                  src={photoOf(f)!}
                  alt=""
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              ) : (
                f.icon
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-[4.2cqw] leading-tight">
                {f.title}
              </span>
              <span className="block truncate text-[2.8cqw] text-[#2b0b2e]/55">
                {f.sub}
              </span>
            </span>
            <span className="rounded-full bg-[#FA51A2]/12 px-[2cqw] py-[0.6cqw] text-[2.5cqw] font-semibold text-[#FA51A2]">
              {f.tag}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pb-[7cqw]">
        {done && (
          <div className={s.found}>
            <button
              onClick={onSave}
              className={cn(
                "w-full rounded-full bg-[#FA51A2] py-[3.2cqw] text-center text-[3.6cqw] font-semibold text-white shadow-lg shadow-[#FA51A2]/30 transition-transform duration-200",
                pressing && "scale-95 bg-[#e03f8d]"
              )}
            >
              Save my world
            </button>
            <button
              onClick={onAgain}
              className="mx-auto mt-[2.5cqw] flex items-center gap-[1.2cqw] text-[2.8cqw] text-[#2b0b2e]/50 hover:text-[#2b0b2e]"
            >
              <RotateCcw className="h-[3cqw] w-[3cqw]" aria-hidden /> Found in 4
              seconds. Again?
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Around the phone: what each chapter adds to your world               */
/* ------------------------------------------------------------------ */

function Extra({
  on,
  className,
  children,
  delay = 0,
}: {
  on: boolean;
  className: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute z-20 transition-all duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]",
        on ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
        className
      )}
      style={{ transitionDelay: on ? `${delay}ms` : "0ms" }}
    >
      <div className={s.float} style={{ animationDelay: `${delay * 3}ms` }}>
        {children}
      </div>
    </div>
  );
}

const card =
  "rounded-2xl bg-white/95 text-[#2b0b2e] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)] backdrop-blur";

function Avatar({
  letter,
  bg,
  flag,
  photo,
}: {
  letter: string;
  bg: string;
  flag?: string;
  /** A portrait (the demo's AI-made faces); the initial shows until it loads. */
  photo?: string;
}) {
  return (
    <span
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white font-serif text-sm text-white md:h-11 md:w-11 md:text-base"
      style={{ background: bg }}
    >
      {letter}
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full rounded-full object-cover" />
      )}
      {flag && (
        <span className="absolute -bottom-1 -right-1 text-[0.8rem] md:text-sm">
          {flag}
        </span>
      )}
    </span>
  );
}

function Extras({ active }: { active: number }) {
  return (
    <>
      {/* 2 · Your memories */}
      <Extra
        on={active === 1}
        className="-right-[34%] top-[9%] w-[150px] md:-right-[58%] md:w-[230px]"
        delay={80}
      >
        <div className={cn(card, "p-2.5 md:p-3.5")}>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-[#FA51A2] md:text-[0.62rem]">
            Concert
          </p>
          <p className="font-serif text-[0.95rem] leading-tight md:text-xl">
            Velvet Coast
          </p>
          <p className="text-[0.6rem] text-[#2b0b2e]/55 md:text-xs">
            Live at Harbour Arena · Oslo
          </p>
          <div className="mt-1.5 flex justify-between border-t border-dashed border-[#2b0b2e]/20 pt-1.5 text-[0.6rem] md:text-xs">
            <span>★★★★★</span>
            <span className="text-[#2b0b2e]/55">12 photos · 4 videos</span>
          </div>
        </div>
      </Extra>
      <Extra
        on={active === 1}
        className="-left-[30%] bottom-[16%] w-[118px] md:left-auto md:-right-[46%] md:bottom-[6%] md:w-[180px]"
        delay={220}
      >
        <div className={cn(card, "-rotate-6 p-1.5 pb-0")}>
          <div className="relative aspect-[4/5] overflow-hidden rounded-xl">
            <Image
              src="/site/photos/CH.jpg"
              alt=""
              fill
              sizes="190px"
              className="object-cover"
            />
            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#FA51A2] px-2 py-0.5 text-[0.55rem] font-semibold text-white md:text-[0.65rem]">
              1 year ago today
            </span>
          </div>
          <p className="px-1 py-1.5 text-[0.62rem] font-medium md:text-xs">
            🇨🇭 Switzerland · One to remember
          </p>
        </div>
      </Extra>

      {/* 3 · Friends map */}
      <Extra on={active === 2} className="-left-[26%] bottom-[7%] md:-left-[62%] md:bottom-[16%]" delay={80}>
        <div className={cn(card, "flex items-center gap-2 p-2 pr-3 md:p-2.5 md:pr-4")}>
          <div className="flex -space-x-2.5">
            {FRIENDS.slice(0, 3).map((f) => (
              <Avatar key={f.name} letter={f.name[0]} bg={f.color} photo={f.photo} />
            ))}
          </div>
          <p className="text-[0.62rem] font-semibold leading-tight md:text-sm">
            {FRIENDS.length} friends
            <br />
            <span className="font-normal text-[#2b0b2e]/60">{byCountry.size} countries between them</span>
          </p>
        </div>
      </Extra>


      <Extra on={active === 2} className="hidden md:-right-[80%] md:top-[1%] md:block md:w-[290px]" delay={240}>
        <WorldConnect on={active === 2} />
      </Extra>

      {/* 4 · Experience Network */}
      <Extra
        on={active === 3}
        className="-left-[34%] top-[10%] w-[160px] md:-left-[60%] md:w-[240px]"
        delay={80}
      >
        <div className={cn(card, "flex items-center gap-2.5 p-2.5 md:p-3")}>
          <Avatar letter="A" bg="#FA51A2" flag="🇪🇪" photo="/site/people/anna.jpg" />
          <p className="min-w-0 text-[0.62rem] leading-tight md:text-sm">
            <span className="font-semibold">Anna</span> was at the same concert
            <span className="mt-1 block w-fit rounded-full bg-[#2b0b2e] px-2 py-0.5 text-[0.55rem] font-semibold text-white md:text-[0.65rem]">
              Follow
            </span>
          </p>
        </div>
      </Extra>
      <Extra
        on={active === 3}
        className="-right-[30%] top-[44%] md:-right-[52%]"
        delay={220}
      >
        <div className="space-y-2">
          {[
            "🏨 Stays in Kyoto",
            "🎟️ Things to do in Lisbon",
            "✈️ Cheapest flights to Tokyo",
          ].map((t, i) => (
            <p
              key={t}
              className={cn(
                card,
                "w-fit rounded-full px-3 py-1.5 text-[0.62rem] font-semibold md:text-sm",
                i === 1 && "ml-4",
                i === 2 && "hidden md:block"
              )}
            >
              {t}
            </p>
          ))}
        </div>
      </Extra>
    </>
  );
}
