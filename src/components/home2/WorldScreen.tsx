"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { RotateCcw } from "lucide-react";
import { COUNTRIES, countryByCode } from "@/lib/countries";
import { SAMPLE_CODES, SAMPLE_HOME } from "./world";
import { TextureGlobe } from "./TextureGlobe";

// The real globe (three.js) is only fetched once this screen appears, after
// the scan, and only on computers: phones get the light TextureGlobe.
const RealGlobe = dynamic(() => import("./RealGlobe"), { ssr: false });

const CONTINENTS = new Set(SAMPLE_CODES.map((c) => countryByCode(c)?.continent)).size;
const PCT = Math.round((SAMPLE_CODES.length / COUNTRIES.length) * 1000) / 10;

/**
 * "My World" as the app shows it: the app's own globe, home in pink and the
 * rest in orange, lighting up one by one as the world is saved.
 */
export function WorldScreen({ onAgain, lite = false }: { onAgain?: () => void; lite?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [lit, setLit] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setSize(Math.round(el.clientWidth));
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

  return (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#2b0b2e_0%,#1a0820_45%,#12041a_100%)] px-[5cqw] pt-[15cqw] text-white">
      <p className="text-[2.6cqw] font-bold uppercase tracking-[0.2em] text-[#ffd1e8]/60">My World</p>
      <p className="mt-[1cqw] font-serif text-[7.4cqw] leading-[1.05]">
        <span className="tabular-nums">{lit}</span> of 196 countries.
      </p>
      <div ref={box} className="relative mx-auto mt-[2cqw] aspect-square w-full [@media(pointer:coarse)]:pointer-events-none" aria-label="Your countries on a globe">
        {size > 0 &&
          (lite ? (
            <div className="flex h-full w-full items-center justify-center">
              <TextureGlobe size={Math.round(size * 0.86)} lit={SAMPLE_CODES.slice(0, lit)} home={SAMPLE_HOME} seconds={90} facing={-45} />
            </div>
          ) : (
            <RealGlobe size={size} lit={lit} />
          ))}
      </div>
      <div className="mt-[3cqw] grid grid-cols-3 gap-[2cqw]">
        {[
          [String(SAMPLE_CODES.length), "Countries"],
          [`${PCT}%`, "World explored"],
          [`${CONTINENTS}/6`, "Continents"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[3cqw] border border-white/10 bg-white/[0.05] px-[2cqw] py-[2.6cqw] text-center">
            <p className="font-serif text-[5.6cqw] leading-none">{v}</p>
            <p className="mt-[1cqw] text-[2.2cqw] font-semibold uppercase tracking-[0.08em] text-white/50">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-[3cqw] flex items-center justify-center gap-[3cqw] text-[2.6cqw] text-white/55">
        <span className="flex items-center gap-[1cqw]">
          <span className="h-[2cqw] w-[2cqw] rounded-full bg-[#FA51A2]" /> Home
        </span>
        <span className="flex items-center gap-[1cqw]">
          <span className="h-[2cqw] w-[2cqw] rounded-full bg-[#FB7822]" /> Been there
        </span>
      </div>
      <div className="mt-[4cqw] rounded-[3cqw] border border-white/10 bg-white/[0.04] p-[3cqw]">
        <p className="text-[2.3cqw] font-semibold uppercase tracking-[0.14em] text-white/45">Just added from your photos</p>
        <div className="mt-[2cqw] flex flex-wrap gap-[1.6cqw]">
          {["IS", "PE", "TH", "MA"].map((c) => (
            <span key={c} className="rounded-full bg-[#FB7822]/15 px-[2.4cqw] py-[1cqw] text-[2.8cqw] text-[#ffd1e8]">
              {countryByCode(c)?.flag} {countryByCode(c)?.name}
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
