"use client";

import { useEffect, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { FRIENDS } from "./FriendsMap";
import { TextureGlobe } from "./TextureGlobe";
import { SAMPLE_CODES } from "./world";
import s from "./home2.module.css";

const MIA = FRIENDS[0];
const SHARED = SAMPLE_CODES.filter((c) => MIA.codes.includes(c));
const fade = "transition-[opacity,transform] duration-500 ease-out";

function Earth({ label, color, letter, seconds }: { label: string; color: string; letter: string; seconds: number }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <TextureGlobe size={58} texture="/site/earth-day.jpg" seconds={seconds} />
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
 * drift together, the countries you share appear, then you follow each other.
 * The card never changes size; things only fade and slide (smooth on phones).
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
    <div className={cn("rounded-3xl bg-white p-4 text-[#2b0b2e] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)]", className)}>
      <p className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.2em] text-[#FA51A2]">
        <Sparkles size={12} aria-hidden /> World Connect
      </p>
      <p className="mt-1 text-sm leading-snug text-[#2b0b2e]/70">Hold your phone close to a friend&rsquo;s.</p>

      {/* Two worlds, drifting together */}
      <div className="relative mt-4 flex h-[92px] items-start justify-center">
        <div className="transition-transform duration-1000 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${together ? 6 : -34}px)` }}>
          <Earth label="You" color="#FB7822" letter="Y" seconds={30} />
        </div>
        <div className="relative w-4">
          <span className={cn(s.pulse, "absolute left-1/2 top-[29px] -ml-4 -mt-4 h-8 w-8 rounded-full border-2 border-[#FA51A2]", phase === 1 ? "visible" : "invisible")} />
        </div>
        <div className="transition-transform duration-1000 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(${together ? -6 : 34}px)` }}>
          <Earth label={MIA.name} color={MIA.color} letter={MIA.name[0]} seconds={34} />
        </div>
      </div>

      {/* What you share: its space is always kept, it only fades in */}
      <div className={cn(fade, "mt-2", phase >= 2 ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")}>
        <p className="font-serif text-lg leading-tight">
          You share <span className="italic text-[#FA51A2]">{SHARED.length} countries</span>
        </p>
        <p className="mt-1.5 flex flex-wrap gap-1 text-base leading-none">
          {SHARED.map((c) => (
            <span key={c} title={countryByCode(c)?.name}>
              {countryByCode(c)?.flag}
            </span>
          ))}
        </p>
      </div>
      <div className={cn(fade, "mt-3", phase >= 3 ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2b0b2e] px-3 py-1.5 text-xs font-semibold text-white">
          <Check size={13} aria-hidden /> Following each other
        </span>
      </div>
    </div>
  );
}
