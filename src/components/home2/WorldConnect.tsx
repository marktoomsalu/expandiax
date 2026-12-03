"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { FRIENDS } from "./FriendsMap";
import { TextureGlobe } from "./TextureGlobe";
import { SAMPLE_CODES } from "./world";
import s from "./home2.module.css";

// World Connect as the app shows it (the /touch reveal): two glowing rings
// that meet with a spark, the countries you've both been to counting up in
// gold, and the globe in three colours: both, only you, only them.

const MIA = FRIENDS[0];
const BOTH = "#f5b32b";
const YOU = "#FB7822";
const THEM = "#9b5cf6";
const fade = "transition-[opacity,transform] duration-700 ease-out";

// A night sky: a few dozen tiny stars, drawn once.
const STARS = Array.from({ length: 34 }, (_, i) => `radial-gradient(1px 1px at ${(i * 37) % 100}% ${(i * 61 + 13) % 100}%, rgba(255,255,255,${0.35 + ((i * 7) % 5) / 10}) 50%, transparent 51%)`).join(",");

function Ring({ letter, from, to, photo }: { letter: string; from: string; to: string; photo?: string }) {
  return (
    <span className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full font-serif text-2xl text-white" style={{ background: `linear-gradient(#1b0a20,#1b0a20) padding-box, linear-gradient(135deg, ${from}, ${to}) border-box`, border: "3px solid transparent", boxShadow: `0 0 22px ${to}66` }}>
      {letter}
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full rounded-full object-cover" />
      )}
    </span>
  );
}

export function WorldConnect({ on, className }: { on: boolean; className?: string }) {
  const [phase, setPhase] = useState(0); // 0 apart · 1 they meet · 2 the reveal · 3 following
  const [n, setN] = useState(0);

  const { both, mine, theirs, colors, lit } = useMemo(() => {
    const me = new Set(SAMPLE_CODES);
    const them = new Set(MIA.codes);
    const both = SAMPLE_CODES.filter((c) => them.has(c));
    const mine = SAMPLE_CODES.filter((c) => !them.has(c));
    const theirs = MIA.codes.filter((c) => !me.has(c));
    const colors: Record<string, string> = {};
    for (const c of both) colors[c] = BOTH;
    for (const c of mine) colors[c] = YOU;
    for (const c of theirs) colors[c] = THEM;
    return { both, mine, theirs, colors, lit: [...both, ...mine, ...theirs] };
  }, []);

  useEffect(() => {
    if (!on) {
      setPhase(0);
      return;
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    const loop = () => {
      timers = [setTimeout(() => setPhase(1), 700), setTimeout(() => setPhase(2), 1700), setTimeout(() => setPhase(3), 4200), setTimeout(() => setPhase(0), 9800), setTimeout(loop, 10400)];
    };
    loop();
    return () => timers.forEach(clearTimeout);
  }, [on]);

  // The number counts up as it's revealed.
  useEffect(() => {
    if (phase < 2) {
      setN(0);
      return;
    }
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setN(Math.min(both.length, i));
      if (i >= both.length) clearInterval(t);
    }, 70);
    return () => clearInterval(t);
  }, [phase, both.length]);

  const met = phase >= 1;
  const shown = phase >= 2;

  return (
    <div
      className={cn("relative overflow-hidden rounded-[28px] px-5 pb-5 pt-6 text-center text-white shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/10", className)}
      style={{ background: `${STARS}, radial-gradient(90% 70% at 50% 30%, #3d1744 0%, #1b0a20 75%)` }}
    >
      {/* Two rings meeting, a spark where they touch */}
      <div className="relative flex h-16 items-center justify-center">
        <div className="transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${met ? 6 : -30}px)` }}>
          <Ring letter="Y" from={YOU} to="#FA51A2" />
        </div>
        <span
          className={cn("relative z-10 -mx-1 h-4 w-4 rounded-full transition-all duration-500", met ? "scale-100 opacity-100" : "scale-0 opacity-0")}
          style={{ background: "radial-gradient(circle, #fff7d6 0%, #f5b32b 45%, rgba(245,179,43,0) 70%)", boxShadow: "0 0 18px 6px rgba(245,179,43,0.55)" }}
        />
        {phase === 1 && <span className={cn(s.pulse, "absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-[#f5b32b]")} />}
        <div className="transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${met ? -6 : 30}px)` }}>
          <Ring letter={MIA.name[0]} from="#FA51A2" to={THEM} photo={MIA.photo} />
        </div>
      </div>
      <p className="mt-3 font-serif text-xl">You &amp; {MIA.name}</p>

      {/* The reveal: always in its place, only fading in */}
      <div className={cn(fade, shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0")}>
        <p className="mt-2 font-serif text-6xl leading-none tabular-nums" style={{ background: "linear-gradient(180deg,#ffe08a,#f5b32b 55%,#d98a12)", WebkitBackgroundClip: "text", color: "transparent" }}>
          {n}
        </p>
        <p className="mt-1 text-sm text-white/75">countries you&rsquo;ve both been to</p>
        <div className="mx-auto mt-3 w-fit" style={{ filter: `drop-shadow(0 0 18px ${YOU}55)` }}>
          <TextureGlobe size={150} lit={lit} colors={colors} seconds={70} facing={15} />
        </div>
        <div className="mx-auto mt-3 flex w-fit items-center gap-1 rounded-full bg-white/[0.07] p-1 text-[11px]">
          {(
            [
              ["Both", both.length, BOTH],
              ["Only you", mine.length, YOU],
              [`Only ${MIA.name}`, theirs.length, THEM],
            ] as const
          ).map(([label, count, color], i) => (
            <span key={label} className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1", i === 0 && "bg-white/10")}>
              <i className="h-2 w-2 rounded-full" style={{ background: color }} /> {label} <b className="font-semibold text-white/60">{count}</b>
            </span>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {both.slice(0, 6).map((c) => (
            <span key={c} className="rounded-full border border-[#f5b32b]/45 bg-[#f5b32b]/10 px-2.5 py-1 text-[11px]">
              {countryByCode(c)?.flag} {countryByCode(c)?.name}
            </span>
          ))}
        </div>
      </div>
      <div className={cn(fade, "mt-4", phase >= 3 ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#2b0b2e]">
          <Check size={13} aria-hidden /> Following each other
        </span>
      </div>
    </div>
  );
}
