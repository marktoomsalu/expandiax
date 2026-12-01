"use client";

import { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { ChevronLeft, ChevronRight, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadLand, type Land } from "./world";

// Italy's three photos in the app (hand-picked from Unsplash, credited as in the app).
const UTM = "utm_source=expandiax&utm_medium=referral";
const PHOTOS = [
  {
    src: "https://images.unsplash.com/photo-1499678329028-101435549a4e?ixid=M3wxMDgzNTIzfDB8MXxzZWFyY2h8MXx8SXRhbHl8ZW58MXwwfHx8MTc5MDQzNzk1MXww&ixlib=rb-4.1.0",
    color: "#262626",
    author: "Anders Jildén",
    user: "andersjilden",
  },
  {
    src: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?ixid=M3wxMDgzNTIzfDB8MXxzZWFyY2h8MTd8fEl0YWx5fGVufDF8MHx8fDE3OTA0Mzc5NTF8MA&ixlib=rb-4.1.0",
    color: "#73a68c",
    author: "Pietro De Grandi",
    user: "peter_mc_greats",
  },
  {
    src: "https://images.unsplash.com/photo-1518098268026-4e89f1a2cd8e?ixid=M3wxMDgzNTIzfDB8MXxzZWFyY2h8NXx8SXRhbHl8ZW58MXwwfHx8MTc5MDQzNzk1MXww&ixlib=rb-4.1.0",
    color: "#404026",
    author: "Luca Micheli",
    user: "lucamicheli",
  },
];
const sized = (src: string) => `${src}&w=640&q=70&auto=format&fit=crop`;

type Stop = { name: string; at: [number, number] };
const MOMENTS: { title: string; when: string; kind: "trip" | "concert"; photo: number; places: Stop[] }[] = [
  {
    title: "Cinque Terre & Tuscany",
    when: "Jul 2023 · 9 days",
    kind: "trip",
    photo: 0,
    places: [
      { name: "Vernazza", at: [9.68, 44.13] },
      { name: "Florence", at: [11.25, 43.77] },
      { name: "Siena", at: [11.33, 43.32] },
    ],
  },
  {
    title: "Summer Static",
    when: "Arena di Verona · 14 Jul 2023",
    kind: "concert",
    photo: 0,
    places: [{ name: "Verona", at: [10.99, 45.44] }],
  },
  {
    title: "The Dolomites",
    when: "Aug 2024 · 6 days",
    kind: "trip",
    photo: 1,
    places: [
      { name: "Lago di Braies", at: [12.08, 46.69] },
      { name: "Cortina", at: [12.14, 46.54] },
    ],
  },
  {
    title: "Rome, slowly",
    when: "Apr 2025 · 4 days",
    kind: "trip",
    photo: 2,
    places: [{ name: "Rome", at: [12.5, 41.9] }],
  },
];
const PLACES = MOMENTS.reduce((n, m) => n + m.places.length, 0);

/**
 * A country in My World, as the app shows it: its photos, where in it you've
 * been, and each trip and event there. It steps through them by itself; tap
 * one to see it.
 */
export function CountryScreen({ on }: { on: boolean }) {
  const [land, setLand] = useState<Land[]>([]);
  const [k, setK] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    loadLand().then(setLand).catch(() => {});
  }, []);

  useEffect(() => {
    if (!on || held) return;
    const t = setInterval(() => setK((x) => (x + 1) % MOMENTS.length), 2800);
    return () => clearInterval(t);
  }, [on, held]);

  const italy = useMemo(() => land.find((f) => f.code === "IT"), [land]);
  const proj = useMemo(() => (italy ? geoMercator().fitExtent([[10, 8], [190, 172]], italy) : null), [italy]);
  const shape = useMemo(() => (proj && italy ? (geoPath(proj)(italy) ?? "") : ""), [proj, italy]);

  const m = MOMENTS[k];
  const pick = (n: number) => {
    setHeld(true);
    setK(n);
  };

  return (
    <div className="flex h-full flex-col bg-[#14090f] text-white">
      {/* Photos */}
      <div className="relative h-[80cqw] shrink-0 overflow-hidden">
        {PHOTOS.map((p, n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.src}
            src={sized(p.src)}
            alt=""
            loading="lazy"
            className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-700", n === m.photo ? "opacity-100" : "opacity-0")}
            style={{ background: p.color }}
          />
        ))}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />
        <span className="absolute left-[4cqw] top-[13cqw] flex items-center gap-[0.6cqw] rounded-full bg-black/35 px-[2.4cqw] py-[1cqw] text-[2.8cqw] backdrop-blur">
          <ChevronLeft className="h-[3cqw] w-[3cqw]" aria-hidden /> My World
        </span>
        <a
          href={`https://unsplash.com/@${PHOTOS[m.photo].user}?${UTM}`}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-[4.4cqw] right-[4cqw] z-10 rounded-full bg-black/35 px-[2cqw] py-[0.8cqw] text-[2.1cqw] text-white/70 backdrop-blur"
        >
          {PHOTOS[m.photo].author} · Unsplash
        </a>
        <div className="absolute inset-x-0 bottom-0 px-[5cqw] pb-[4cqw]">
          <p className="text-[2.5cqw] font-semibold uppercase tracking-[0.22em] text-white/70">Europe · {MOMENTS.filter((x) => x.kind === "trip").length} trips</p>
          <p className="mt-[1cqw] font-serif text-[9cqw] leading-none">🇮🇹 Italy</p>
          <p className="mt-[1.4cqw] text-[3cqw] text-white/75">
            {PLACES} places · 1 concert · 2023 – 2025
          </p>
          <div className="mt-[2.4cqw] flex gap-[1.2cqw]">
            {PHOTOS.map((p, n) => (
              <span key={p.src} className={cn("h-[1.1cqw] rounded-full transition-all", n === m.photo ? "w-[5cqw] bg-white" : "w-[1.6cqw] bg-white/40")} />
            ))}
          </div>
        </div>
      </div>

      {/* Where in Italy, and each trip and event there */}
      <div className="flex min-h-0 flex-1 flex-col px-[4cqw] pt-[3.5cqw]">
        <div className="relative rounded-[3cqw] border border-white/10 bg-white/[0.04]">
          <svg viewBox="0 0 200 180" className="h-[46cqw] w-full">
            {shape && <path d={shape} fill="rgba(255,209,232,0.13)" stroke="rgba(255,209,232,0.35)" strokeWidth={0.8} />}
            {proj &&
              MOMENTS.flatMap((x, n) =>
                x.places.map((pl) => {
                  const xy = proj(pl.at);
                  if (!xy) return null;
                  const hit = n === k;
                  return (
                    <g key={`${n}-${pl.name}`}>
                      {hit && <circle cx={xy[0]} cy={xy[1]} r={10} fill="rgba(250,81,162,0.25)" />}
                      <circle cx={xy[0]} cy={xy[1]} r={hit ? 4.5 : 3} fill={hit ? "#FA51A2" : "#FB7822"} stroke="#14090f" strokeWidth={1.2} />

                    </g>
                  );
                })
              )}
          </svg>
          <p className="absolute left-[2.4cqw] top-[2cqw] text-[2.3cqw] font-semibold uppercase tracking-[0.14em] text-white/45">Where you&rsquo;ve been</p>
          <p key={k} className="absolute bottom-[2cqw] left-[2.4cqw] right-[2.4cqw] truncate text-[2.6cqw] font-semibold text-[#ffd1e8]">
            {m.places.map((p) => p.name).join(" · ")}
          </p>
        </div>
        <ul className="mt-[2.4cqw] space-y-[1cqw]">
          {MOMENTS.map((x, n) => (
            <li key={x.title}>
              <button
                onClick={() => pick(n)}
                className={cn(
                  "flex w-full items-center gap-[2.4cqw] rounded-[2.6cqw] px-[2.4cqw] py-[1.7cqw] text-left transition-colors",
                  n === k ? "bg-white/[0.1]" : "bg-transparent"
                )}
              >
                <span className={cn("flex h-[6.4cqw] w-[6.4cqw] shrink-0 items-center justify-center rounded-full", x.kind === "concert" ? "bg-[#FA51A2]" : "bg-[#FB7822]")}>
                  {x.kind === "concert" ? <Music className="h-[3.2cqw] w-[3.2cqw]" aria-hidden /> : <span className="text-[2.8cqw] font-bold">{x.places.length}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-[3.6cqw] leading-tight">{x.title}</span>
                  <span className="block truncate text-[2.5cqw] text-white/50">
                    {x.kind === "concert" ? "Concert · " : "Trip · "}
                    {x.when}
                  </span>
                </span>
                <ChevronRight className="h-[3.2cqw] w-[3.2cqw] shrink-0 text-white/30" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
