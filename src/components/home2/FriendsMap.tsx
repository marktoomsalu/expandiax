"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { loadLand, type Land } from "./world";

// An example circle of friends, and where each has been. `photo`: an
// AI-made travel photos for the demo (public/site/people), not real people: some portraits, some seen from afar.
export const FRIENDS = [
  { name: "Mia", color: "#FA51A2", from: "🇪🇪", photo: "/site/people/mia.jpg", codes: ["JP", "KR", "TH", "VN", "ID", "AU", "US", "FR", "IT", "ES", "PT"] },
  { name: "Leo", color: "#4a1450", from: "🇫🇮", photo: "/site/people/leo.jpg", codes: ["PE", "MX", "AR", "CL", "BR", "US", "CA", "JP", "IS"] },
  { name: "Anna", color: "#FB7822", from: "🇪🇪", photo: "/site/people/anna.jpg", codes: ["JP", "IS", "NO", "FR", "DE", "IT", "GR", "MA", "TZ", "KE"] },
  { name: "Jonas", color: "#2b0b2e", from: "🇩🇪", photo: "/site/people/jonas.jpg", codes: ["ES", "PT", "MA", "ZA", "NA", "JP", "CN", "IN", "TH"] },
  { name: "Sara", color: "#c2417f", from: "🇸🇪", photo: "/site/people/sara.jpg", codes: ["IT", "GR", "TR", "EG", "JO", "AE", "TH", "VN", "MX"] },
  { name: "Kai", color: "#e0629a", from: "🇳🇴", photo: "/site/people/kai.jpg", codes: ["US", "CA", "IS", "NZ", "AU", "ID", "PE", "FR", "ES"] },
];
export type Friend = (typeof FRIENDS)[number];
const YEARS = ["2019", "2021", "2022", "2023", "2024", "2025"];

export const byCountry = new Map<string, typeof FRIENDS>();
for (const f of FRIENDS) for (const c of f.codes) byCountry.set(c, [...(byCountry.get(c) ?? []), f]);
const TOP = [...byCountry.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 6).map(([c]) => c);

export const SHADES = ["#5c1f55", "#a2307a", "#FA51A2", "#FB7822"];
export const shade = (n: number) => (n === 0 ? "rgba(255,209,232,0.13)" : SHADES[Math.min(n, 4) - 1]);

/** A friend's face: their portrait, or their initial on their colour while it loads or if it's missing. */
export function FriendFace({ f, size = 36, className, ring }: { f: Friend; size?: number; className?: string; ring?: string }) {
  const [ok, setOk] = useState(true);
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-serif text-white", className)}
      style={{ width: size, height: size, background: f.color, fontSize: size * 0.42, boxShadow: ring ? `0 0 0 ${Math.max(2, size / 14)}px ${ring}` : undefined }}
    >
      {f.name[0]}
      {ok && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.photo} alt="" loading="lazy" onError={() => setOk(false)} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  );
}

const W = 960;
const H = 470;

const REGIONS: { key: string; label: string; continents: string[] | null }[] = [
  { key: "world", label: "World", continents: null },
  { key: "europe", label: "Europe", continents: ["Europe"] },
  { key: "asia", label: "Asia", continents: ["Asia"] },
  { key: "americas", label: "Americas", continents: ["North America", "South America"] },
  { key: "africa", label: "Africa", continents: ["Africa"] },
  { key: "oceania", label: "Oceania", continents: ["Oceania"] },
];

/** The friends map from the app, as a demo with example friends: tap a country, see who's been. */
export function FriendsMap() {
  const box = useRef<HTMLDivElement>(null);
  const [land, setLand] = useState<Land[]>([]);
  const [sel, setSel] = useState("JP");
  const [region, setRegion] = useState("world");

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

  // The whole world, or one region filling the frame.
  const path = useMemo(() => {
    const r = REGIONS.find((x) => x.key === region)!;
    const focus = r.continents ? land.filter((f) => f.code && r.continents!.includes(countryByCode(f.code)?.continent ?? "")) : land;
    // Russia stretches Europe to the Pacific: frame Europe without it.
    const frame = region === "europe" ? focus.filter((f) => f.code !== "RU") : focus;
    const proj = frame.length
      ? geoNaturalEarth1().fitExtent([[12, 12], [W - 12, H - 12]], { type: "FeatureCollection", features: frame })
      : geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
    return geoPath(proj);
  }, [land, region]);
  const shapes = useMemo(() => land.map((f, n) => ({ f, d: path(f) ?? "", key: `${f.id}-${n}` })), [land, path]);

  const country = countryByCode(sel);
  const who = byCountry.get(sel) ?? [];

  return (
    <section id="friends-map" className="scroll-mt-16 bg-[#fbf5f0] px-4 py-16 text-[#2b0b2e] md:py-14" aria-labelledby="fm-h">
      <div className="mx-auto max-w-6xl">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#FA51A2]">Try it yourself</p>
        <h2 id="fm-h" className="mt-3 font-serif text-[2.1rem] leading-[1.06] md:text-[2.6rem]">
          How much of the world have your friends explored?
        </h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-[#2b0b2e]/65">
          Explore our interactive demo. Select any country to see who has been there and imagine what the map could look like with your own friends.
        </p>

        <div ref={box} className="mt-6 grid gap-3 md:mt-7 md:grid-cols-[1fr_300px] md:gap-4">
          {/* The map */}
          <div className="relative overflow-hidden rounded-[28px] bg-[#2b0b2e] p-2 md:rounded-[32px] md:p-4">
            <div className="no-scrollbar relative z-10 flex gap-1.5 overflow-x-auto p-1">
              {REGIONS.map((r) => (
                <button
                  key={r.key}
                  onClick={() => setRegion(r.key)}
                  className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition", region === r.key ? "bg-[#FA51A2] text-white" : "bg-white/[0.07] text-white/70 hover:bg-white/15")}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <svg viewBox={`0 0 ${W} ${H}`} className="aspect-[96/47] w-full touch-manipulation select-none md:max-h-[52vh]" role="group" aria-label="Friends map, interactive demo: tap a country">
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
              {/* It's a demo, and what the colours mean: both in one corner */}
              <span className="absolute right-1 top-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70 md:right-2 md:top-2">
                Interactive demo
              </span>
              <div className="absolute bottom-1 left-1 flex items-center gap-2.5 rounded-full bg-[#2b0b2e]/85 px-3 py-1.5 text-[10px] text-white/70 md:bottom-2 md:left-2 md:text-xs">
                <span>Friends who&rsquo;ve been</span>
                {["1", "2", "3", "4+"].map((l, i) => (
                  <span key={l} className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SHADES[i] }} />
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Who's been */}
          <div className="flex flex-col rounded-[28px] border border-[#2b0b2e]/10 bg-white p-5 md:rounded-[32px]">
            <p className="font-serif text-2xl leading-tight">
              <span className="mr-1.5">{country?.flag}</span>
              {country?.name}
            </p>
            <p className="mt-1 text-sm text-[#2b0b2e]/60">
              {who.length ? `${who.length} ${who.length === 1 ? "friend has" : "friends have"} been` : "None of your friends yet. You could be the first."}
            </p>
            <ul className="mt-3 space-y-2">
              {who.map((f, i) => (
                <li key={f.name} className="flex items-center gap-3">
                  <FriendFace f={f} size={34} />
                  <span className="flex-1 text-sm">
                    <span className="font-semibold">{f.name}</span> <span className="text-[#2b0b2e]/50">{f.from}</span>
                  </span>
                  <span className="text-xs text-[#2b0b2e]/50">{YEARS[(i * 2 + f.name.length) % YEARS.length]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#2b0b2e]/45">Most visited countries</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TOP.map((c) => (
                <button
                  key={c}
                  onClick={() => setSel(c)}
                  className={cn("rounded-full px-2.5 py-1 text-xs font-medium transition", c === sel ? "bg-[#2b0b2e] text-white" : "bg-[#2b0b2e]/[0.06] hover:bg-[#2b0b2e]/10")}
                >
                  {countryByCode(c)?.flag} {countryByCode(c)?.name}
                </button>
              ))}
            </div>
            {/* Phones: straight to the store. Computers: the download part, with the code to scan. */}
            <a href="/get" className="mt-8 rounded-full bg-[#2b0b2e] py-3 text-center text-sm font-semibold text-white transition hover:bg-[#4a1450] md:mt-auto">
              Try it with your real friends
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
