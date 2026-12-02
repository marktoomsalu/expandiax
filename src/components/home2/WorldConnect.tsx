"use client";

import { useEffect, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { FRIENDS } from "./FriendsMap";
import { SAMPLE_CODES } from "./world";
import s from "./home2.module.css";

const MIA = FRIENDS[0];
const SHARED = SAMPLE_CODES.filter((c) => MIA.codes.includes(c));

function Earth({ size, label, color, letter }: { size: number; label: string; color: string; letter: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <div className={cn(s.earth, "rounded-full")} style={{ width: size, height: size, ["--s" as string]: `${size}px` }} />
        <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white font-serif text-xs text-white" style={{ background: color }}>
          {letter}
        </span>
      </div>
      <p className="mt-2 text-xs font-semibold text-[#2b0b2e]">{label}</p>
    </div>
  );
}

/**
 * World Connect, as it happens in the app: two phones held close, two worlds
 * drift together, and the countries you share appear, then you follow each
 * other. It plays on a loop while it's on screen.
 */
export function WorldConnect({ on, className }: { on: boolean; className?: string }) {
  const [phase, setPhase] = useState(0); // 0 apart · 1 together · 2 shared · 3 following

  useEffect(() => {
    if (!on) {
      setPhase(0);
      return;
    }
    const steps = [
      [900, 1],
      [2000, 2],
      [3600, 3],
      [7600, 0],
    ] as const;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const loop = () => {
      timers = steps.map(([t, p]) => setTimeout(() => setPhase(p), t));
      timers.push(setTimeout(loop, 8200));
    };
    loop();
    return () => timers.forEach(clearTimeout);
  }, [on]);

  const together = phase >= 1;

  return (
    <div className={cn("rounded-3xl bg-white/95 p-4 text-[#2b0b2e] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)] backdrop-blur", className)}>
      <p className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.2em] text-[#FA51A2]">
        <Sparkles size={12} aria-hidden /> World Connect
      </p>
      <p className="mt-1 text-sm leading-snug text-[#2b0b2e]/70">Hold your phone close to a friend&rsquo;s.</p>

      {/* Two worlds, drifting together */}
      <div className="relative mt-4 flex h-[92px] items-start justify-center">
        <div className="transition-transform duration-1000 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${together ? 6 : -34}px)` }}>
          <Earth size={58} label="You" color="#FB7822" letter="Y" />
        </div>
        <div className="relative w-4">
          {phase === 1 && <span className={cn(s.pulse, "absolute left-1/2 top-[29px] -ml-4 -mt-4 h-8 w-8 rounded-full border-2 border-[#FA51A2]")} />}
        </div>
        <div className="transition-transform duration-1000 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${together ? -6 : 34}px)` }}>
          <Earth size={58} label={MIA.name} color={MIA.color} letter={MIA.name[0]} />
        </div>
      </div>

      {/* What you share */}
      <div className={cn("overflow-hidden transition-all duration-500", phase >= 2 ? "max-h-40 opacity-100" : "max-h-0 opacity-0")}>
        <p className="mt-2 font-serif text-lg leading-tight">
          You share <span className="italic text-[#FA51A2]">{SHARED.length} countries</span>
        </p>
        <p className="mt-1 flex flex-wrap gap-1 text-base leading-none">
          {SHARED.map((c, i) => (
            <span key={c} className="transition-opacity duration-300" style={{ opacity: phase >= 2 ? 1 : 0, transitionDelay: `${i * 70}ms` }} title={countryByCode(c)?.name}>
              {countryByCode(c)?.flag}
            </span>
          ))}
        </p>
      </div>
      <div className={cn("transition-all duration-500", phase >= 3 ? "mt-3 max-h-12 opacity-100" : "max-h-0 opacity-0")}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2b0b2e] px-3 py-1.5 text-xs font-semibold text-white">
          <Check size={13} aria-hidden /> Following each other
        </span>
      </div>
    </div>
  );
}
