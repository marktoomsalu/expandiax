"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { RotateCcw } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { SAMPLE_CODES, SAMPLE_HOME } from "./world";
import { TextureGlobe } from "./TextureGlobe";
import { cn } from "@/lib/utils";
import s from "./home2.module.css";

// The real globe (three.js) is only fetched once this screen appears, after
// the scan, and only on computers: phones get the light TextureGlobe.
const RealGlobe = dynamic(() => import("./RealGlobe"), { ssr: false });

const CONTINENTS = new Set(SAMPLE_CODES.map((c) => countryByCode(c)?.continent)).size;
const EVENTS = 31;

// Events from the year, as keepsakes around the globe (photos: public/site/events, Unsplash).
const KEEPSAKES = [
  { src: "/site/events/e02.jpg", title: "Velvet Coast", tag: "🎵", pos: "left-[1%] top-[4%]", tilt: "-rotate-[8deg]", delay: 900 },
  { src: "/site/events/e06.jpg", title: "Olympic Stadium", tag: "⚽", pos: "right-[0%] top-[30%]", tilt: "rotate-[7deg]", delay: 1500 },
  { src: "/site/events/e08.jpg", title: "City Marathon", tag: "🏃", pos: "left-[3%] bottom-[3%]", tilt: "rotate-[4deg]", delay: 2100 },
];

// Just found in the photos: trips and events side by side.
const ADDED = [
  { src: "/site/photos/IS.jpg", label: "Iceland", sub: "Trip" },
  { src: "/site/events/e02.jpg", label: "Velvet Coast", sub: "Concert" },
  { src: "/site/photos/PE.jpg", label: "Peru", sub: "Trip" },
  { src: "/site/events/e06.jpg", label: "Olympic Stadium", sub: "Match" },
];

/**
 * "My World" as the app shows it, both halves of it: the globe with its
 * countries lighting up one by one, and around it the concerts, matches
 * and festivals of the same years, popping in as keepsakes.
 */
export function WorldScreen({ onAgain, lite = false }: { onAgain?: () => void; lite?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [lit, setLit] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setSize(Math.round(el.clientWidth * 0.74));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Light the countries up one by one, once the globe has had a moment to appear.
  useEffect(() => {
    let n = 0;
    let t: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      t = setInterval(() => {
        n += 1;
        setLit(n);
        if (n >= SAMPLE_CODES.length) clearInterval(t);
      }, 90);
    }, 700);
    return () => {
      clearTimeout(start);
      clearInterval(t);
    };
  }, []);
  const events = Math.round((lit / SAMPLE_CODES.length) * EVENTS);

  return (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#2b0b2e_0%,#1a0820_45%,#12041a_100%)] px-[5cqw] pt-[15cqw] text-white">
      <p className="text-[2.6cqw] font-bold uppercase tracking-[0.2em] text-[#ffd1e8]/60">My World</p>
      <p className="mt-[1cqw] font-serif text-[7cqw] leading-[1.08]">
        <span className="tabular-nums">{lit}</span> countries,{" "}
        <span className="italic text-[#FA51A2]">
          <span className="tabular-nums">{events}</span> events.
        </span>
      </p>

      <div ref={box} className="relative mx-auto mt-[1cqw] aspect-square w-full [@media(pointer:coarse)]:pointer-events-none" aria-label="Your countries on a globe, with your events around it">
        <div className="absolute inset-0 flex items-center justify-center">
          {size > 0 &&
            (lite ? (
              <TextureGlobe size={Math.round(size * 0.92)} lit={SAMPLE_CODES.slice(0, lit)} home={SAMPLE_HOME} seconds={90} facing={-45} />
            ) : (
              <div style={{ width: size, height: size }}>
                <RealGlobe size={size} lit={lit} />
              </div>
            ))}
        </div>
        {KEEPSAKES.map((k) => (
          <div key={k.title} className={cn("pointer-events-none absolute w-[27%]", k.pos, k.tilt)}>
            <div className={s.keep} style={{ animationDelay: `${k.delay}ms` }}>
              <div className={s.keepFloat} style={{ animationDelay: `${k.delay / 3}ms` }}>
                <div className="rounded-[2.2cqw] bg-white p-[1.1cqw] pb-[1.6cqw] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.7)]">
                  <div className="relative aspect-square overflow-hidden rounded-[1.4cqw]">
                    <Image src={k.src} alt="" fill sizes="120px" className="object-cover" />
                    <span className="absolute left-[1cqw] top-[1cqw] text-[3cqw] drop-shadow">{k.tag}</span>
                  </div>
                  <p className="mt-[1cqw] truncate px-[0.4cqw] text-[2.3cqw] font-semibold text-[#2b0b2e]">{k.title}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-[2cqw] grid grid-cols-3 gap-[2cqw]">
        {[
          [String(SAMPLE_CODES.length), "Countries"],
          [String(EVENTS), "Events"],
          [`${CONTINENTS}/6`, "Continents"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[3cqw] border border-white/10 bg-white/[0.05] px-[2cqw] py-[2.4cqw] text-center">
            <p className="font-serif text-[5.4cqw] leading-none">{v}</p>
            <p className="mt-[1cqw] text-[2.2cqw] font-semibold uppercase tracking-[0.08em] text-white/50">{l}</p>
          </div>
        ))}
      </div>

      <div className="mt-[3cqw] rounded-[3cqw] border border-white/10 bg-white/[0.04] p-[3cqw]">
        <p className="text-[2.3cqw] font-semibold uppercase tracking-[0.14em] text-white/45">Just added from your photos</p>
        <div className="mt-[2cqw] grid grid-cols-4 gap-[2cqw]">
          {ADDED.map((a, i) => (
            <div key={a.label} className={s.found} style={{ animationDelay: `${600 + i * 150}ms` }}>
              <div className="relative aspect-square overflow-hidden rounded-[2.2cqw]">
                <Image src={a.src} alt="" fill sizes="80px" className="object-cover" />
              </div>
              <p className="mt-[1cqw] truncate text-[2.4cqw] font-semibold text-[#ffd1e8]">{a.label}</p>
              <p className="text-[2.1cqw] text-white/45">{a.sub}</p>
            </div>
          ))}
        </div>
      </div>
      {/* And what's next: an event coming up, friends going. */}
      <div className={cn(s.found, "mt-[3cqw] flex items-center gap-[2.6cqw] rounded-[3cqw] bg-gradient-to-r from-[#FA51A2] to-[#FB7822] p-[2.2cqw] pr-[3cqw] shadow-[0_12px_28px_-14px_rgba(250,81,162,0.9)]")} style={{ animationDelay: "1400ms" }}>
        <div className="relative h-[11cqw] w-[11cqw] shrink-0 overflow-hidden rounded-[2cqw]">
          <Image src="/site/events/e15.jpg" alt="" fill sizes="56px" className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[2.1cqw] font-bold uppercase tracking-[0.14em] text-white/80">Coming up · in 3 weeks</p>
          <p className="truncate font-serif text-[3.8cqw] leading-tight text-white">Summer Tide Festival</p>
        </div>
        <div className="flex shrink-0 items-center">
          {["/site/people/mia.jpg", "/site/people/leo.jpg"].map((src, i) => (
            <span key={src} className={cn("relative h-[6.4cqw] w-[6.4cqw] overflow-hidden rounded-full ring-[0.6cqw] ring-[#FB7822]", i > 0 && "-ml-[2cqw]")}>
              <Image src={src} alt="" fill sizes="32px" className="object-cover" />
            </span>
          ))}
        </div>
      </div>
      {onAgain && (
        <button onClick={onAgain} className="mx-auto mb-[6cqw] mt-auto flex items-center gap-[1.2cqw] text-[2.8cqw] text-white/45 hover:text-white">
          <RotateCcw className="h-[3cqw] w-[3cqw]" aria-hidden /> Watch it find them again
        </button>
      )}
    </div>
  );
}
