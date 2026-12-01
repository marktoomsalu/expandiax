"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { StoreBadges } from "@/components/AppStoreBadge";
import { COUNTRIES } from "@/lib/countries";
import { SAMPLE_CODES } from "./world";

const GlobeScene = dynamic(() => import("./GlobeScene"), { ssr: false });

// Photos that drift in from the edges and hang around the globe, each one a place on it.
const FLOATERS = [
  {
    code: "IS",
    label: "🇮🇸 Iceland",
    year: "2023",
    x: "4%",
    y: "12%",
    r: -7,
    w: 150,
    from: [-260, -40],
    mobile: true,
  },
  {
    code: "PE",
    label: "🇵🇪 Peru",
    year: "2022",
    x: "80%",
    y: "6%",
    r: 6,
    w: 140,
    from: [260, -60],
    mobile: true,
  },
  {
    code: "TH",
    label: "🇹🇭 Thailand",
    year: "2024",
    x: "86%",
    y: "52%",
    r: -5,
    w: 150,
    from: [280, 40],
    mobile: false,
  },
  {
    code: "MA",
    label: "🇲🇦 Morocco",
    year: "2021",
    x: "1%",
    y: "58%",
    r: 5,
    w: 140,
    from: [-280, 60],
    mobile: false,
  },
  {
    code: "NZ",
    label: "🇳🇿 New Zealand",
    year: "2025",
    x: "70%",
    y: "70%",
    r: 8,
    w: 128,
    from: [220, 160],
    mobile: true,
  },
  {
    code: "GR",
    label: "🇬🇷 Greece",
    year: "2024",
    x: "16%",
    y: "78%",
    r: -9,
    w: 124,
    from: [-220, 160],
    mobile: true,
  },
];

const PCT = Math.round((SAMPLE_CODES.length / COUNTRIES.length) * 1000) / 10;

function useWidth() {
  const [w, setW] = useState(0);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

export function Hero() {
  const width = useWidth();
  const still = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const globeY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const mobile = width > 0 && width < 768;
  const size = width
    ? Math.min(Math.round(width * (mobile ? 1.18 : 0.78)), 960)
    : 0;

  return (
    <section
      ref={ref}
      className="relative isolate min-h-[100svh] overflow-hidden bg-[#12041a] text-white"
      aria-labelledby="hero-h"
    >
      {/* Light from below the horizon, and a soft vignette */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(120%_70%_at_50%_100%,#5a1650_0%,#2b0b2e_38%,#12041a_70%)]"
      />
      <div
        aria-hidden
        className="absolute left-1/2 top-[58%] -z-10 h-[46rem] w-[46rem] -translate-x-1/2 rounded-full bg-[#FA51A2] opacity-[0.13] blur-[120px]"
      />

      <motion.div
        style={still ? undefined : { y: textY }}
        className="relative z-20 mx-auto max-w-3xl px-5 pt-28 text-center md:pt-36"
      >
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="text-[0.66rem] font-semibold uppercase tracking-[0.26em] text-[#ffd1e8]/70 md:text-[0.72rem] md:tracking-[0.32em]"
        >
          Trips · Concerts · Festivals · Matches
        </motion.p>
        <motion.h1
          id="hero-h"
          initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.2, 0.7, 0.2, 1] }}
          className="mt-4 font-serif text-[3.4rem] leading-[0.95] tracking-tight md:text-[6.5rem]"
        >
          Your world,
          <br />
          <span className="bg-gradient-to-r from-[#FA51A2] via-[#ff7eb9] to-[#FB7822] bg-clip-text italic text-transparent">
            remembered.
          </span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mx-auto mt-5 max-w-md text-base leading-relaxed text-white/70 md:text-lg"
        >
          Every country you&rsquo;ve stood in and every night that made you feel
          alive, on one living globe.
        </motion.p>
        <motion.div
          id="get"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.45 }}
          className="mt-7 flex flex-col items-center gap-3"
        >
          <StoreBadges height={48} className="justify-center" />
          <Link
            href="/start"
            className="text-sm text-white/60 underline-offset-4 transition hover:text-white hover:underline"
          >
            or start on the web &rarr;
          </Link>
        </motion.div>
      </motion.div>

      {/* The globe rises from the bottom of the screen */}
      <div className="absolute inset-x-0 top-0 z-0 flex justify-center [@media(pointer:coarse)]:pointer-events-none">
        <motion.div
          style={still ? undefined : { y: globeY }}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: size ? 1 : 0, scale: size ? 1 : 0.92 }}
          transition={{ duration: 1.6, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <div
            style={{ width: size, height: size, marginTop: mobile ? 470 : 430 }}
            className="relative"
          >
            {size > 0 && <GlobeScene size={size} />}

            {FLOATERS.filter((f) => !mobile || f.mobile).map((f, i) => (
              <motion.figure
                key={f.code}
                className="pointer-events-none absolute rounded-[18px] bg-white p-1.5 pb-0 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.6)]"
                style={{
                  left: f.x,
                  top: f.y,
                  width: mobile ? f.w * 0.68 : f.w,
                  rotate: f.r,
                }}
                initial={
                  still
                    ? false
                    : { opacity: 0, x: f.from[0], y: f.from[1], scale: 0.8 }
                }
                animate={{
                  opacity: 1,
                  x: 0,
                  y: still ? 0 : [0, -10, 0],
                  scale: 1,
                }}
                transition={{
                  opacity: { duration: 0.8, delay: 0.9 + i * 0.16 },
                  x: {
                    duration: 1.4,
                    delay: 0.9 + i * 0.16,
                    ease: [0.2, 0.7, 0.2, 1],
                  },
                  scale: { duration: 1.4, delay: 0.9 + i * 0.16 },
                  y: {
                    duration: 6 + i,
                    delay: 2.4 + i * 0.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }}
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-[13px]">
                  <Image
                    src={`/site/photos/${f.code}.jpg`}
                    alt=""
                    fill
                    sizes="160px"
                    className="object-cover"
                    priority={i < 2}
                  />
                </div>
                <figcaption className="flex items-center justify-between px-1 py-1.5 text-[0.6rem] font-medium text-[#2b0b2e] md:text-[0.68rem]">
                  <span className="truncate">{f.label}</span>
                  <span className="text-[#2b0b2e]/45">{f.year}</span>
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Maya's world, in numbers, sitting on the horizon */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 1.6 }}
        className="absolute inset-x-0 bottom-7 z-20 flex justify-center px-5"
      >
        <div className="flex items-center gap-3 rounded-full border border-white/15 bg-white/10 py-2 pl-2 pr-4 text-sm backdrop-blur-xl">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FA51A2] to-[#FB7822] font-serif text-sm">
            M
          </span>
          <span>
            <span className="font-semibold">
              {SAMPLE_CODES.length} countries
            </span>
            <span className="text-white/60"> · {PCT}% of the world</span>
          </span>
        </div>
      </motion.div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-t from-[#12041a] to-transparent"
      />
    </section>
  );
}
