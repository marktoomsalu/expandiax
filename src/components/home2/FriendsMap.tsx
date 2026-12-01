"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { loadLand, type Land } from "./world";

// An example circle of friends, and where each has been.
export const FRIENDS = [
  { name: "Mia", color: "#FA51A2", from: "🇪🇪", codes: ["JP", "KR", "TH", "VN", "ID", "AU", "US", "FR", "IT", "ES", "PT"] },
  { name: "Leo", color: "#4a1450", from: "🇫🇮", codes: ["PE", "MX", "AR", "CL", "BR", "US", "CA", "JP", "IS"] },
  { name: "Anna", color: "#FB7822", from: "🇪🇪", codes: ["JP", "IS", "NO", "FR", "DE", "IT", "GR", "MA", "TZ", "KE"] },
  { name: "Jonas", color: "#2b0b2e", from: "🇩🇪", codes: ["ES", "PT", "MA", "ZA", "NA", "JP", "CN", "IN", "TH"] },
  { name: "Sara", color: "#c2417f", from: "🇸🇪", codes: ["IT", "GR", "TR", "EG", "JO", "AE", "TH", "VN", "MX"] },
  { name: "Kai", color: "#e0629a", from: "🇳🇴", codes: ["US", "CA", "IS", "NZ", "AU", "ID", "PE", "FR", "ES"] },
];
const YEARS = ["2019", "2021", "2022", "2023", "2024", "2025"];

export const byCountry = new Map<string, typeof FRIENDS>();
for (const f of FRIENDS) for (const c of f.codes) byCountry.set(c, [...(byCountry.get(c) ?? []), f]);
const TOP = [...byCountry.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 6).map(([c]) => c);

export const SHADES = ["#5c1f55", "#a2307a", "#FA51A2", "#FB7822"];
export const shade = (n: number) => (n === 0 ? "rgba(255,209,232,0.13)" : SHADES[Math.min(n, 4) - 1]);

const W = 960;
const H = 470;

/** Tap a country, see who's been: the friends map from the app, with example friends. */
export function FriendsMap() {
  const box = useRef<HTMLDivElement>(null);
  const [land, setLand] = useState<Land[]>([]);
  const [sel, setSel] = useState("JP");

  // Fetch the map only as it comes near the screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          loadLand().then(setLand).catch(() => {});
          io.disconnect();
        }
      },
      { rootMargin: "600px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const path = useMemo(() => {
    const proj = land.length
      ? geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: land })
      : geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
    return geoPath(proj);
  }, [land]);
  const shapes = useMemo(() => land.map((f, n) => ({ f, d: path(f) ?? "", key: `${f.id}-${n}` })), [land, path]);

  const country = countryByCode(sel);
  const who = byCountry.get(sel) ?? [];
  const total = byCountry.size;

  return (
    <section id="friends-map" className="scroll-mt-16 bg-[#fbf5f0] px-4 py-20 text-[#2b0b2e] md:py-28" aria-labelledby="fm-h">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#FA51A2]">Try it</p>
            <h2 id="fm-h" className="mt-3 font-serif text-[2.4rem] leading-[1.02] md:text-6xl">
              Tap a country. <span className="italic text-[#FA51A2]">See who&rsquo;s been.</span>
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-[#2b0b2e]/60">
            Six example friends, {total} countries between them. With yours, it&rsquo;s the people you actually know.
          </p>
        </div>

        <div ref={box} className="mt-8 grid gap-3 md:mt-12 md:grid-cols-[1fr_300px] md:gap-4">
          {/* The map */}
          <div className="relative flex flex-col justify-center overflow-hidden rounded-[28px] bg-[#2b0b2e] p-2 md:rounded-[32px] md:p-5">
            <svg viewBox={`0 0 ${W} ${H}`} className="aspect-[96/47] w-full touch-manipulation select-none" role="group" aria-label="Friends map: tap a country">
              {shapes.map(({ f, d, key }) => {
                const n = f.code ? (byCountry.get(f.code)?.length ?? 0) : 0;
                const on = f.code === sel;
                return (
                  <path
                    key={key}
                    d={d}
                    onClick={() => f.code && setSel(f.code)}
                    fill={shade(n)}
                    stroke={on ? "#fff" : "#2b0b2e"}
                    strokeWidth={on ? 2 : 0.6}
                    className={cn(f.code && "cursor-pointer transition-opacity hover:opacity-80")}
                    role={f.code ? "button" : undefined}
                    aria-label={f.properties.name}
                  />
                );
              })}
            </svg>
            <div className="mt-1 flex items-center justify-between px-2 pb-1 text-[0.65rem] text-white/55 md:text-xs">
              <span>Friends who&rsquo;ve been</span>
              <span className="flex items-center gap-2.5">
                {["1", "2", "3", "4+"].map((l, i) => (
                  <span key={l} className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SHADES[i] }} />
                    {l}
                  </span>
                ))}
              </span>
            </div>
          </div>

          {/* Who's been */}
          <div className="flex flex-col rounded-[28px] border border-[#2b0b2e]/10 bg-white p-5 md:rounded-[32px] md:p-6">
            <p className="text-3xl">{country?.flag}</p>
            <p className="mt-1 font-serif text-3xl">{country?.name}</p>
            <p className="mt-1 text-sm text-[#2b0b2e]/60">
              {who.length ? `${who.length} ${who.length === 1 ? "friend has" : "friends have"} been` : "None of your friends yet. You could be the first."}
            </p>
            <ul className="mt-4 space-y-2.5">
              {who.map((f, i) => (
                <li key={f.name} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full font-serif text-white" style={{ background: f.color }}>
                    {f.name[0]}
                  </span>
                  <span className="flex-1 text-sm">
                    <span className="font-semibold">{f.name}</span> <span className="text-[#2b0b2e]/50">{f.from}</span>
                  </span>
                  <span className="text-xs text-[#2b0b2e]/50">{YEARS[(i * 2 + f.name.length) % YEARS.length]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#2b0b2e]/45">Where your friends go most</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TOP.map((c) => (
                <button
                  key={c}
                  onClick={() => setSel(c)}
                  className={cn("rounded-full px-3 py-1.5 text-xs font-medium transition", c === sel ? "bg-[#2b0b2e] text-white" : "bg-[#2b0b2e]/[0.06] hover:bg-[#2b0b2e]/10")}
                >
                  {countryByCode(c)?.flag} {countryByCode(c)?.name}
                </button>
              ))}
            </div>
            <Link href="/start" className="mt-6 rounded-full bg-[#2b0b2e] py-3 text-center text-sm font-semibold text-white transition hover:bg-[#4a1450] md:mt-auto">
              See where your friends have been
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
