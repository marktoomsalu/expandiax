"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { INSTAGRAM_URL, TIKTOK_URL } from "@/components/SiteChrome";

const ease = [0.2, 0.7, 0.2, 1] as const;
const rise = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.8, ease },
};

/** Floating pill at the top: the mark, and the one thing to do. */
export function PillNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <nav className="flex w-full max-w-3xl items-center justify-between rounded-full border border-white/10 bg-[#160620]/90 py-1.5 pl-4 pr-1.5 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2 text-white" aria-label="ExpandiaX">
          <Image src="/logo-mark-white.svg" alt="" width={22} height={22} />
          <span className="font-serif text-lg">ExpandiaX</span>
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/sign-in" className="rounded-full px-3 py-2 text-sm text-white/70 transition hover:text-white">
            Sign in
          </Link>
          <a href="#get-app" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#2b0b2e] transition hover:bg-[#ffd1e8]">
            Get the app
          </a>
        </div>
      </nav>
    </header>
  );
}

function Ticket() {
  return (
    <div className="rounded-2xl bg-white/95 p-3 text-[#2b0b2e] shadow-xl">
      <p className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-[#FA51A2]">Concert</p>
      <p className="mt-0.5 font-serif text-xl">The Northern Lights</p>
      <p className="text-xs text-[#2b0b2e]/55">City Stadium · London · 31 Aug</p>
      <div className="mt-2 flex items-center justify-between border-t border-dashed border-[#2b0b2e]/20 pt-2 text-xs">
        <span>★★★★★</span>
        <span className="text-[#2b0b2e]/55">8 photos · 3 videos</span>
      </div>
    </div>
  );
}

const CARDS = [
  {
    bg: "bg-[#FA51A2]",
    ink: "text-white",
    eyebrow: "Your countries",
    title: "Every country you’ve been to, on one globe.",
    art: (
      <p className="font-serif leading-none text-white">
        <span className="text-[7.5rem]">23</span>
        <span className="text-3xl text-white/70"> / 196</span>
      </p>
    ),
  },
  {
    bg: "bg-gradient-to-br from-[#4a1450] to-[#2b0b2e]",
    ink: "text-white",
    eyebrow: "Your events",
    title: "The nights you were there.",
    art: <Ticket />,
  },
  {
    bg: "bg-[#ffd1e8]",
    ink: "text-[#2b0b2e]",
    eyebrow: "On iPhone",
    title: "Your trips, found in your photos.",
    art: (
      <div className="relative h-36">
        {["ID", "KE", "VN"].map((c, n) => (
          <div
            key={c}
            className="absolute bottom-0 h-32 w-24 overflow-hidden rounded-2xl border-4 border-white shadow-lg"
            style={{ left: `${n * 28}%`, rotate: `${(n - 1) * 8}deg`, zIndex: n === 1 ? 2 : 1 }}
          >
            <Image src={`/site/photos/${c}.jpg`} alt="" fill sizes="100px" className="object-cover" />
          </div>
        ))}
      </div>
    ),
  },
  {
    bg: "bg-[#FB7822]",
    ink: "text-white",
    eyebrow: "Your friends",
    title: "See who’s been there before you book.",
    art: (
      <div className="flex items-center gap-3">
        <div className="flex -space-x-3">
          {["#2b0b2e", "#FA51A2", "#ffd1e8", "#4a1450"].map((c, n) => (
            <span key={c} className="h-11 w-11 rounded-full border-[3px] border-[#FB7822]" style={{ background: c, zIndex: 4 - n }} />
          ))}
        </div>
        <p className="text-sm font-medium leading-tight">4 friends have
          <br />been to Japan 🇯🇵</p>
      </div>
    ),
  },
  {
    bg: "bg-[#2b0b2e]",
    ink: "text-white",
    eyebrow: "One to remember",
    title: "One year ago today, you were here.",
    photo: "CH",
  },
  {
    bg: "bg-white",
    ink: "text-[#2b0b2e]",
    eyebrow: "Free for everyone",
    title: "No ads. No subscriptions. Nothing locked.",
    art: (
      <p className="font-serif text-[6.5rem] leading-none">
        <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text text-transparent">€0</span>
      </p>
    ),
  },
];

/** Colour blocks you swipe through, one idea each. */
export function ColorCards() {
  const row = useRef<HTMLDivElement>(null);
  const nudge = (d: number) => row.current?.scrollBy({ left: d * 360, behavior: "smooth" });

  return (
    <section className="bg-[#fbf5f0] py-20 text-[#2b0b2e] md:py-28" aria-labelledby="cards-h">
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-5">
        <motion.h2 {...rise} id="cards-h" className="max-w-xl font-serif text-[2.6rem] leading-[1.02] md:text-6xl">
          Everything you&rsquo;ve lived, <span className="italic text-[#FA51A2]">in one place.</span>
        </motion.h2>
        <div className="hidden gap-2 md:flex">
          {[-1, 1].map((d) => (
            <button
              key={d}
              onClick={() => nudge(d)}
              aria-label={d < 0 ? "Back" : "Next"}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#2b0b2e]/15 transition hover:bg-[#2b0b2e] hover:text-white"
            >
              {d < 0 ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={row}
        className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-6 [scrollbar-width:none]"
        style={{ paddingInline: "max(1.25rem, calc((100vw - 72rem) / 2 + 1.25rem))", scrollPaddingInline: "max(1.25rem, calc((100vw - 72rem) / 2 + 1.25rem))" }}
      >
        {CARDS.map((c, n) => (
          <motion.article
            key={c.title}
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: Math.min(n, 3) * 0.08, ease }}
            className={`relative flex h-[440px] w-[80vw] max-w-[340px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[32px] p-7 shadow-[0_30px_60px_-30px_rgba(43,11,46,0.35)] md:snap-start ${c.bg} ${c.ink}`}
          >
            {c.photo && (
              <>
                <Image src={`/site/photos/${c.photo}.jpg`} alt="" fill sizes="340px" className="object-cover" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#2b0b2e]/85 via-[#2b0b2e]/20 to-[#2b0b2e]/70" />
              </>
            )}
            <div className="relative">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] opacity-70">{c.eyebrow}</p>
              <h3 className="mt-3 font-serif text-[2rem] leading-[1.05]">{c.title}</h3>
            </div>
            <div className="relative">
              {c.art ?? (
                <span className="inline-flex rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#2b0b2e]">🇨🇭 Switzerland · 1 year ago</span>
              )}
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  { n: "1", title: "Tap your countries", body: "Two minutes, and your whole world is on the globe." },
  { n: "2", title: "Let it find your trips", body: "On iPhone, ExpandiaX finds them in your photos. Or add them yourself." },
  { n: "3", title: "Relive it, share it", body: "Your events, your memories, your map, ready for a story." },
];

export function ThreeSteps() {
  return (
    <section className="bg-[#fbf5f0] px-5 pb-24 text-[#2b0b2e] md:pb-32" aria-labelledby="steps-h">
      <div className="mx-auto max-w-6xl">
        <motion.h2 {...rise} id="steps-h" className="text-center font-serif text-[2.2rem] leading-tight md:text-5xl">
          Three steps. <span className="italic">That&rsquo;s it.</span>
        </motion.h2>
        <div className="mt-10 grid gap-3 md:mt-12 md:grid-cols-3 md:gap-4">
          {STEPS.map((s, i) => (
            <motion.div
              key={s.n}
              {...rise}
              transition={{ ...rise.transition, delay: i * 0.1 }}
              className="flex gap-5 rounded-[28px] border border-[#2b0b2e]/10 bg-white p-6 md:block md:p-7"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FA51A2] to-[#FB7822] font-serif text-lg text-white">
                {s.n}
              </span>
              <div>
                <h3 className="font-serif text-2xl md:mt-6">{s.title}</h3>
                <p className="mt-1.5 leading-relaxed text-[#2b0b2e]/60 md:mt-2">{s.body}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCTA() {
  return (
    <section id="get-app" className="relative overflow-hidden bg-[#12041a] px-5 pb-12 pt-24 text-white md:pt-32" aria-labelledby="end-h">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,#5a1650_0%,transparent_70%)]" />
      <div className="relative mx-auto max-w-3xl text-center">
        <motion.h2 {...rise} id="end-h" className="font-serif text-[3rem] leading-[0.98] md:text-[5.5rem]">
          Your world
          <br />
          <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text italic text-transparent">is waiting.</span>
        </motion.h2>
        <motion.p {...rise} className="mx-auto mt-5 max-w-sm text-white/65">
          Free on iPhone and Android. No ads, no subscriptions.
        </motion.p>
        <motion.div {...rise} className="mt-8 flex flex-col items-center gap-3">
          <StoreBadges height={52} className="justify-center" />
          <Link href="/start" className="text-sm text-white/60 underline-offset-4 hover:text-white hover:underline">
            or start on the web &rarr;
          </Link>
        </motion.div>
      </div>

      <footer className="relative mx-auto mt-24 flex max-w-6xl flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-sm text-white/45 md:flex-row">
        <p>© {new Date().getFullYear()} ExpandiaX</p>
        <div className="flex flex-wrap justify-center gap-5">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">Instagram</a>
          <a href={TIKTOK_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">TikTok</a>
          <Link href="/partners" className="hover:text-white">For partners</Link>
          <Link href="/terms" className="hover:text-white">Terms</Link>
          <Link href="/privacy" className="hover:text-white">Privacy</Link>
        </div>
      </footer>
    </section>
  );
}
