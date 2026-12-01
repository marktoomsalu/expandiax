"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Real screen recordings from the app. Only what's out on the App Store.
const SCREENS = [
  { id: "fromphotos", tab: "Discover", title: "It finds your trips for you", body: "ExpandiaX looks through your photos on iPhone and brings back the trips you forgot to write down." },
  { id: "countries", tab: "Countries", title: "Every country, one tap", body: "All 196 countries. Tap the ones you've been to, and your world fills in." },
  { id: "memories", tab: "Events", title: "The nights you were there", body: "Concerts, festivals and matches, with the venue, your rating and the song that stuck." },
  { id: "netmap", tab: "Friends", title: "Where your friends have been", body: "See who you know has been where, before you book." },
  { id: "then", tab: "One to remember", title: "A memory, every day", body: "One year ago today: the trip, the photos, ready to share." },
];

export function PhoneShowcase() {
  const [i, setI] = useState(0);
  const [seen, setSeen] = useState(false);
  const [progress, setProgress] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  // Only load and play once the phone is on screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setSeen(true);
      const v = video.current;
      if (!v) return;
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (seen) video.current?.play().catch(() => {});
  }, [i, seen]);

  const s = SCREENS[i];

  return (
    <section className="relative overflow-hidden bg-[#160620] px-5 py-20 text-white md:py-28" aria-labelledby="app-h">
      <div aria-hidden className="absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FA51A2] opacity-[0.12] blur-[120px]" />
      <div className="relative mx-auto max-w-5xl">
        <div className="text-center md:text-left">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-[#ffd1e8]/70">Inside the app</p>
          <h2 id="app-h" className="mt-3 font-serif text-[2.6rem] leading-[1.02] md:text-6xl">
            Made to feel <span className="italic text-[#FA51A2]">like a memory.</span>
          </h2>
        </div>

        {/* Tabs scroll sideways on a phone */}
        <div className="-mx-5 mt-8 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:hidden">
          {SCREENS.map((x, n) => (
            <button
              key={x.id}
              onClick={() => {
                    setProgress(0);
                    setI(n);
                  }}
              className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${n === i ? "bg-white text-[#2b0b2e]" : "bg-white/10 text-white/70"}`}
            >
              {x.tab}
            </button>
          ))}
        </div>

        <div className="mt-8 grid items-center gap-10 md:mt-14 md:grid-cols-[1fr_auto] md:gap-16">
          {/* Desktop: the list, the active one opened up */}
          <ol className="hidden space-y-2 md:block">
            {SCREENS.map((x, n) => (
              <li key={x.id}>
                <button
                  onClick={() => {
                    setProgress(0);
                    setI(n);
                  }}
                  className={`relative w-full overflow-hidden rounded-3xl px-6 py-5 text-left transition ${n === i ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}
                >
                  <p className={`font-serif text-2xl transition ${n === i ? "text-white" : "text-white/45"}`}>{x.title}</p>
                  <AnimatePresence initial={false}>
                    {n === i && (
                      <motion.p
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="max-w-sm overflow-hidden pt-1.5 text-white/65"
                      >
                        {x.body}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  {n === i && (
                    <span
                      className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[#FA51A2] to-[#FB7822] transition-[width] duration-200 ease-linear"
                      style={{ width: `${progress * 100}%` }}
                    />
                  )}
                </button>
              </li>
            ))}
          </ol>

          <div ref={box} className="mx-auto">
            <div className="relative h-[560px] w-[270px] rounded-[48px] bg-[#0b0210] p-[9px] shadow-[0_50px_100px_-30px_rgba(250,81,162,0.45),inset_0_0_0_1.5px_rgba(255,255,255,0.14)] md:h-[640px] md:w-[308px]">
              <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-[#2b0b2e]">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.video
                    key={s.id}
                    ref={video}
                    src={seen ? `/site/${s.id}.mp4` : undefined}
                    poster={`/site/${s.id}.jpg`}
                    muted
                    playsInline
                    preload={seen ? "auto" : "none"}
                    onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
                    onEnded={() => {
                      setProgress(0);
                      setI((n) => (n + 1) % SCREENS.length);
                    }}
                    className="absolute inset-0 h-full w-full object-cover object-top"
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    aria-label={`ExpandiaX app: ${s.title}`}
                  />
                </AnimatePresence>
              </div>
              <div aria-hidden className="absolute left-1/2 top-[18px] h-[26px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
            </div>
            <p className="mx-auto mt-6 max-w-[290px] text-center text-white/65 md:hidden">{s.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
