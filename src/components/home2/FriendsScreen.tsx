"use client";

import { useEffect, useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { Compass, Home } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { byCountry, shade } from "./FriendsMap";
import { loadLand, type Land } from "./world";

// The countries the screen taps through by itself, like someone exploring.
const TOUR = ["JP", "IT", "PE", "TH", "IS"];

/** The app's "Where your friends have been" screen, drawn live inside the phone. */
export function FriendsScreen({ on }: { on: boolean }) {
  const [land, setLand] = useState<Land[]>([]);
  const [k, setK] = useState(0);

  useEffect(() => {
    if (on && !land.length) loadLand().then(setLand).catch(() => {});
  }, [on, land.length]);

  useEffect(() => {
    if (!on) return;
    setK(0);
    const t = setInterval(() => setK((x) => x + 1), 2600);
    return () => clearInterval(t);
  }, [on]);

  // The map is drawn once; each step only moves the white outline.
  const { base, outline } = useMemo(() => {
    if (!land.length) return { base: null, outline: new Map<string, string>() };
    const path = geoPath(geoNaturalEarth1().fitExtent([[2, 2], [298, 158]], { type: "FeatureCollection", features: land }));
    const outline = new Map<string, string>();
    const base = land.map((f, n) => {
      const d = path(f) ?? "";
      if (f.code && TOUR.includes(f.code)) outline.set(f.code, d);
      const count = f.code ? (byCountry.get(f.code)?.length ?? 0) : 0;
      return <path key={`${f.id}-${n}`} d={d} fill={count ? shade(count) : "#2c2233"} stroke="#140b17" strokeWidth={0.3} />;
    });
    return { base, outline };
  }, [land]);

  const sel = TOUR[k % TOUR.length];
  const c = countryByCode(sel);
  const who = byCountry.get(sel) ?? [];

  return (
    <div className="flex h-full flex-col bg-[#140b17] px-[4.5cqw] pt-[16cqw] text-white">
      <p className="font-serif text-[5.6cqw] leading-tight">Where your friends have been</p>
      <p className="mt-[0.8cqw] text-[2.9cqw] text-white/50">Tap a country to see who&rsquo;s been.</p>
      <div className="mt-[3cqw] flex gap-[1.6cqw] text-[2.8cqw]">
        {["World", "Europe", "Asia", "Americas"].map((t, i) => (
          <span key={t} className={cn("rounded-full px-[2.6cqw] py-[1cqw]", i === 0 ? "bg-[#FA51A2] text-white" : "bg-white/[0.07] text-white/65")}>
            {t}
          </span>
        ))}
      </div>

      <div className="mt-[3cqw] rounded-[3.4cqw] border border-white/10 bg-[#1b1220] p-[2cqw]">
        <svg viewBox="0 0 300 160" className="w-full">
          {base}
          {outline.get(sel) && <path d={outline.get(sel)} fill="none" stroke="#fff" strokeWidth={1.2} />}
        </svg>
        <div className="mt-[1cqw] flex justify-between text-[2.3cqw] text-white/45">
          <span>Friends who&rsquo;ve been</span>
          <span className="flex gap-[1.4cqw]">
            {["1", "2", "3", "4+"].map((l, i) => (
              <span key={l} className="flex items-center gap-[0.6cqw]">
                <span className="h-[1.8cqw] w-[1.8cqw] rounded-[0.4cqw]" style={{ background: shade(i + 1) }} />
                {l}
              </span>
            ))}
          </span>
        </div>
      </div>

      {/* The country just tapped */}
      <div className="mt-[3cqw] rounded-[3.4cqw] border border-white/10 bg-[#1b1220] p-[3.4cqw]">
        <p className="font-serif text-[5.4cqw]">
          {c?.flag} {c?.name}
        </p>
        <p className="text-[2.9cqw] text-white/55">
          {who.length} {who.length === 1 ? "friend has" : "friends have"} been
        </p>
        <div className="mt-[2.4cqw] grid grid-cols-2 gap-[1.8cqw]">
          {who.slice(0, 6).map((f) => (
            <span key={f.name} className="flex items-center gap-[1.6cqw] rounded-full bg-white/[0.06] py-[1cqw] pl-[1cqw] text-[2.9cqw]">
              <span className="relative flex h-[5.4cqw] w-[5.4cqw] items-center justify-center overflow-hidden rounded-full font-serif text-[2.8cqw]" style={{ background: f.color }}>
                {f.name[0]}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              </span>
              {f.name}
            </span>
          ))}
        </div>
        <p className="mt-[2.6cqw] text-[2.9cqw] font-semibold text-[#FA51A2]">Explore {c?.name} &rarr;</p>
      </div>

      <div className="mt-auto mb-[4cqw] flex justify-around rounded-full bg-[#2b0b2e] py-[2.4cqw] text-[2.4cqw] text-white/70">
        <span className="flex flex-col items-center gap-[0.6cqw]">
          <Home className="h-[4cqw] w-[4cqw]" aria-hidden /> Home
        </span>
        <span className="flex flex-col items-center gap-[0.6cqw] text-[#FA51A2]">
          <Compass className="h-[4cqw] w-[4cqw]" aria-hidden /> Explore
        </span>
      </div>
    </div>
  );
}
