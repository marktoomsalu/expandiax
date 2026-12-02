"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { Lock, Sparkles } from "lucide-react";
import { stockPhotoFor, stockUrl, type StockPhoto } from "@/lib/stockPhotos";
import Link from "next/link";
import { ExternalLink } from "@/components/ExternalLink";

// The wall: three columns of travel photos (curated Unsplash, credited
// below), each drifting at its own pace.
const COLUMNS = [
  ["JP", "IS", "MA", "PE", "NZ", "TR"],
  ["IT", "NO", "TZ", "VN", "AU", "GR"],
  ["PT", "CH", "MX", "TH", "ZA", "CU"],
];

// What adds up, one after another: countries, and every kind of memory.
const TALLY: { emoji: string; label: string; kind: "country" | "memory" }[] = [
  { emoji: "🇯🇵", label: "Japan", kind: "country" },
  { emoji: "🎤", label: "A concert", kind: "memory" },
  { emoji: "🇮🇸", label: "Iceland", kind: "country" },
  { emoji: "⚽", label: "A match", kind: "memory" },
  { emoji: "🎪", label: "A festival", kind: "memory" },
  { emoji: "🇵🇪", label: "Peru", kind: "country" },
  { emoji: "🏃", label: "A marathon", kind: "memory" },
  { emoji: "🇮🇹", label: "Italy", kind: "country" },
  { emoji: "🎓", label: "A conference", kind: "memory" },
];

/** The wall's first photos (the ones in view), fetched ahead: while the globe screen is up, so the wall arrives whole. */
export function preloadInviteWall() {
  for (const col of COLUMNS) {
    col.slice(0, 4).forEach((cc, i) => {
      const p = stockPhotoFor(cc, `invite${i}`);
      if (p) new Image().src = stockUrl(p.raw, 360, "3:4", 70);
    });
  }
}

/**
 * The first screen of "Find my world": a wall of travel photos drifting by,
 * countries and memories adding up over it, and one button. It should feel
 * like a game you want to play: see in seconds how big your world is.
 */
export function InviteHero({
  mode,
  error,
  onStart,
  onManual,
  burst = false,
}: {
  mode: "new" | "member";
  error: string | null;
  onStart: () => void;
  onManual: () => void;
  /** Arriving from the globe: the photos burst out of where it was, into the wall. */
  burst?: boolean;
}) {
  const reduce = useReducedMotion();
  const columns = useMemo(() => COLUMNS.map((col) => col.map((cc, i) => stockPhotoFor(cc, `invite${i}`)).filter((p): p is StockPhoto => !!p)), []);
  const credits = useMemo(() => [...new Map(columns.flat().map((p) => [p.author, p])).values()], [columns]);
  const [showCredits, setShowCredits] = useState(false);

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#14051a]">
      {/* The wall */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[72dvh] overflow-hidden">
        <div className="absolute inset-0">
        <div className="absolute -inset-x-16 -top-24 bottom-0 flex -rotate-[8deg] gap-3 opacity-90">
          {columns.map((col, c) => (
            <motion.div
              key={c}
              className="flex flex-1 flex-col gap-3"
              animate={reduce ? undefined : { y: c % 2 ? ["-50%", "0%"] : ["0%", "-50%"] }}
              transition={{ y: { duration: 46 + c * 9, repeat: Infinity, ease: "linear" } }}
            >
              {[...col, ...col].map((p, i) => (
                <WallTile key={i} photo={p} eager={i < 3} burst={burst && !reduce} />
              ))}
            </motion.div>
          ))}
        </div>
        </div>
        {/* Into the night at the bottom, so the words read */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,5,26,0.55)_0%,rgba(20,5,26,0.05)_25%,rgba(20,5,26,0.25)_55%,#14051a_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(250,81,162,0.25),transparent_60%)]" />
      </div>

      {/* What adds up */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-6 pt-[calc(2rem+env(safe-area-inset-top))]">
        <Tally />
      </div>

      {/* The words and the button */}
      <div className="relative z-10 mx-auto w-full max-w-md px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <motion.h1
          className="text-center font-serif text-[2.6rem] leading-[1.05]"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: burst ? 0.75 : 0.3, duration: 0.7 }}
        >
          {mode === "new" ? (
            <>
              How big is <span className="italic text-[#ff8cc6]">your world?</span>
            </>
          ) : (
            <>
              What&apos;s <span className="italic text-[#ff8cc6]">missing</span> from your map?
            </>
          )}
        </motion.h1>
        <motion.p className="mt-3 text-center text-base leading-relaxed text-white/75" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: burst ? 0.95 : 0.6, duration: 0.7 }}>
          Countries, trips, concerts, matches, festivals: all added up from your photos, in seconds.
        </motion.p>
        {error && <p className="mt-3 text-center text-sm text-[#ffb3b3]">{error}</p>}

        <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: burst ? 1.1 : 0.85, duration: 0.6 }} className="mt-7">
          <motion.button
            type="button"
            onClick={onStart}
            className="btn-accent relative w-full overflow-hidden py-4 text-lg shadow-[0_14px_40px_-10px_rgba(250,81,162,0.8)]"
            whileTap={{ scale: 0.97 }}
          >
            {!reduce && (
              <motion.span
                aria-hidden
                className="absolute inset-y-0 w-16 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                initial={{ x: -120 }}
                animate={{ x: 480 }}
                transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
              />
            )}
            <span className="relative inline-flex items-center gap-2">
              <Sparkles size={20} aria-hidden /> {mode === "new" ? "Discover my world" : "Find them"}
            </span>
          </motion.button>
          <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-xs text-white/65">
            <Lock size={12} aria-hidden /> Dates and places, read on your phone. You review it all.
          </p>
          {/* The other way in, as real a choice as the first: no photos needed. */}
          <button
            type="button"
            onClick={onManual}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-white/[0.08] py-3 text-[15px] font-medium text-white ring-1 ring-white/25 transition-colors hover:bg-white/15"
          >
            {mode === "new" ? (
              <>
                Add it myself <span className="font-normal text-white/60">· no photo access</span>
              </>
            ) : (
              "Not now"
            )}
          </button>
          {/* Came here by mistake from the first screen's button? The way back in. */}
          {mode === "new" && (
            <Link href="/sign-in" className="mt-4 block text-center text-sm text-white/60 hover:text-white">
              I already have an account
            </Link>
          )}
          <div className="mt-3 text-center">
            <button type="button" onClick={() => setShowCredits((v) => !v)} className="text-[10px] text-white/35 hover:text-white/60">
              Photos: Unsplash
            </button>
            {showCredits && (
              <p className="mt-1 text-[10px] leading-relaxed text-white/45">
                {credits.map((p, i) => (
                  <span key={p.author}>
                    <ExternalLink href={p.authorUrl} className="underline-offset-2 hover:underline">
                      {p.author}
                    </ExternalLink>
                    {i < credits.length - 1 ? ", " : ""}
                  </span>
                ))}{" "}
                on{" "}
                <ExternalLink href={credits[0]?.unsplashUrl ?? "https://unsplash.com"} className="underline-offset-2 hover:underline">
                  Unsplash
                </ExternalLink>
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

// Where the globe was on the screen before (its middle, a little above the screen's).
const GLOBE_Y = 0.38;
const TILT = (8 * Math.PI) / 180;

/**
 * One photo of the wall. Arriving from the globe, it bursts out of where the
 * globe just shrank away, spinning a little and growing into its place;
 * the ones nearest the middle first. Off screen, it's simply there.
 */
function WallTile({ photo, eager, burst }: { photo: StockPhoto; eager: boolean; burst: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const controls = useAnimationControls();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!burst || !el) {
      controls.set({ opacity: 1 });
      return;
    }
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (r.bottom < 0 || r.top > vh) {
      controls.set({ opacity: 1 });
      return;
    }
    // From the globe's middle to here, on screen; the wall is turned 8° to the left, so turned back for its own moves.
    const dx = vw / 2 - (r.left + r.width / 2);
    const dy = vh * GLOBE_Y - (r.top + r.height / 2);
    const x = dx * Math.cos(TILT) - dy * Math.sin(TILT);
    const y = dx * Math.sin(TILT) + dy * Math.cos(TILT);
    const delay = Math.min(0.45, (Math.hypot(dx, dy) / Math.hypot(vw, vh)) * 0.7);
    controls.set({ x, y, scale: 0.12, rotate: (Math.random() - 0.5) * 50, opacity: 0 });
    void controls.start({
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      opacity: 1,
      transition: {
        default: { type: "spring", stiffness: 70, damping: 14, mass: 0.9, delay },
        opacity: { duration: 0.2, delay },
      },
    });
  }, [burst, controls]);
  return (
    <motion.div
      ref={ref}
      animate={controls}
      initial={{ opacity: burst ? 0 : 1 }}
      className="relative aspect-[3/4] w-full shrink-0 overflow-hidden rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
      style={{ background: photo.color }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stockUrl(photo.raw, 360, "3:4", 70)} alt="" className="h-full w-full object-cover" loading={eager ? "eager" : "lazy"} />
    </motion.div>
  );
}

/** Countries and memories adding up, like notifications: the last three, newest on top, with the running total. */
function Tally() {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? TALLY.length : 0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setN((x) => (x >= TALLY.length + 3 ? 0 : x + 1)), 1100);
    return () => clearInterval(t);
  }, [reduce]);
  const shown = TALLY.slice(0, Math.min(n, TALLY.length));
  const countries = shown.filter((t) => t.kind === "country").length;
  const memories = shown.length - countries;

  return (
    <div className="flex w-full max-w-xs flex-col items-center">
      <motion.p className="mb-3 rounded-full bg-black/35 px-4 py-1.5 text-sm text-white/90 ring-1 ring-white/15 backdrop-blur-md" layout>
        🌍 <span className="font-semibold tabular-nums">{countries}</span> {countries === 1 ? "country" : "countries"} ·{" "}
        <span className="font-semibold tabular-nums">{memories}</span> {memories === 1 ? "memory" : "memories"}
      </motion.p>
      <div className="relative h-[156px] w-full">
        <AnimatePresence initial={false}>
          {shown
            .slice(-3)
            .reverse()
            .map((t, i) => (
              <motion.div
                key={t.label}
                layout
                className="absolute inset-x-0 flex items-center gap-3 rounded-2xl bg-white/90 px-4 py-3 text-[#2b0b2e] shadow-[0_12px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl"
                style={{ top: i * 52, zIndex: 3 - i }}
                initial={{ opacity: 0, y: -24, scale: 0.9 }}
                animate={{ opacity: 1 - i * 0.22, y: 0, scale: 1 - i * 0.04 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
              >
                <span className="text-2xl" aria-hidden>
                  {t.emoji}
                </span>
                <span className="flex-1 font-medium">{t.label}</span>
                <span className="rounded-full bg-gradient-to-r from-[#fa51a2] to-[#fb7822] px-2.5 py-0.5 text-xs font-bold text-white">+1</span>
              </motion.div>
            ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
