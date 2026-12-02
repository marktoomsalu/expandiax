"use client";

import { useEffect, useMemo, useState } from "react";
import { geoArea, geoMercator, geoNaturalEarth1, geoPath } from "d3-geo";
import { countryByCode } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { CountryTerrainMap } from "@/components/CountryTerrainMap";
import { loadLand, type Land } from "@/components/home2/world";
import type { CountryShapes } from "@/lib/countryMap";
import { useKeeps, type KeepsakesData } from "./data";

const PLUM = "#2b0b2e";
const PINK = "#FA51A2";
const ORANGE = "#FB7822";
const PAPER = "#f6f1ea";

function useLand() {
  const [land, setLand] = useState<Land[]>([]);
  useEffect(() => {
    loadLand().then(setLand).catch(() => {});
  }, []);
  return land;
}

/* ------------------------------------------------------------------ */
/* Scenes: where the thing lives (a wall, a fridge, a desk)            */
/* ------------------------------------------------------------------ */

export type FrameStyle = "oak" | "black" | "white" | "none";

const FRAME: Record<FrameStyle, string> = {
  oak: "linear-gradient(135deg,#c89f6e,#a77a49 40%,#c49a68 70%,#9c7142)",
  black: "linear-gradient(135deg,#2a2628,#121012)",
  white: "linear-gradient(135deg,#ffffff,#ece8e3)",
  none: "transparent",
};

/** A print on a softly lit wall, in a frame with a mat, or just the paper. */
export function Framed({ frame, ratio, children, wall = "#ebe3d9", width = "72%" }: { frame: FrameStyle; ratio: string; children: React.ReactNode; wall?: string; width?: string }) {
  return (
    <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-[28px]" style={{ background: `radial-gradient(80% 70% at 50% 35%, #fbf7f2 0%, ${wall} 75%)` }}>
      <div className="absolute inset-x-0 bottom-0 h-[14%]" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.08))" }} />
      <div
        className="relative transition-all duration-500"
        style={{
          width,
          aspectRatio: ratio,
          padding: frame === "none" ? 0 : "3.2%",
          background: FRAME[frame],
          boxShadow: frame === "none" ? "0 18px 30px -18px rgba(43,11,46,0.45)" : "0 30px 50px -24px rgba(43,11,46,0.55), 0 4px 10px rgba(43,11,46,0.12)",
        }}
      >
        <div className="relative h-full w-full overflow-hidden" style={{ background: "#fffdfa", padding: frame === "none" ? 0 : "7%", boxShadow: frame === "none" ? undefined : "inset 0 2px 6px rgba(0,0,0,0.18)" }}>
          <div className="h-full w-full">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1 · The Atlas of You                                                */
/* ------------------------------------------------------------------ */

/** The world, every country you've been to filled with a photo you took there. */
export function AtlasArt({ look }: { look: "photos" | "ink" }) {
  const { world: WORLD, countryPhoto: COUNTRY_PHOTO, home: HOME, name: NAME, magnets } = useKeeps();
  const since = magnets.length ? Math.min(...magnets.map((m) => m.year)) : null;
  const land = useLand();
  const W = 600;
  const H = 360;
  const shapes = useMemo(() => {
    if (!land.length) return [];
    const path = geoPath(geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "FeatureCollection", features: land }));
    return land.map((f, i) => ({ f, i, d: path(f) ?? "", b: path.bounds(f) }));
  }, [land]);
  const been = new Set(WORLD);
  return (
    <div className="flex h-full w-full flex-col">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <defs>
          {shapes
            .filter((s) => s.f.code && been.has(s.f.code) && COUNTRY_PHOTO[s.f.code])
            .map((s) => (
              <clipPath key={s.i} id={`atlas-${s.i}`}>
                <path d={s.d} />
              </clipPath>
            ))}
        </defs>
        {shapes.map((s) => {
          const code = s.f.code ?? "";
          const on = been.has(code);
          const photo = look === "photos" && on ? COUNTRY_PHOTO[code] : null;
          if (photo) {
            const [[x0, y0], [x1, y1]] = s.b;
            return (
              <g key={s.i}>
                <image href={photo} x={x0} y={y0} width={Math.max(4, x1 - x0)} height={Math.max(4, y1 - y0)} preserveAspectRatio="xMidYMid slice" clipPath={`url(#atlas-${s.i})`} />
                <path d={s.d} fill="none" stroke={PLUM} strokeOpacity={0.5} strokeWidth={0.4} />
              </g>
            );
          }
          return <path key={s.i} d={s.d} fill={on ? (code === HOME ? PINK : look === "ink" ? PLUM : "#e8b8c9") : "#ece5dc"} stroke="#fffdfa" strokeWidth={0.35} />;
        })}
      </svg>
      <div className="mt-auto flex items-end justify-between pt-[4%] text-[#2b0b2e]">
        <p className="font-serif text-[clamp(10px,3.4cqw,22px)] leading-none">The Atlas of {NAME}</p>
        <p className="text-[clamp(6px,1.6cqw,10px)] uppercase tracking-[0.25em] text-[#2b0b2e]/55">{WORLD.length} countries{since ? ` · since ${since}` : ""}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2 · Where I've Been (the country's terrain map, as a print)          */
/* ------------------------------------------------------------------ */

export function TerrainArt({ country }: { country: string }) {
  const { countryMaps } = useKeeps();
  const key = countryMaps[country] ? country : Object.keys(countryMaps)[0];
  const c = countryMaps[key];
  country = key;
  return (
    <div className="flex h-full w-full flex-col">
      <div className="pointer-events-none min-h-0 flex-1 overflow-hidden">
        <CountryTerrainMap key={country} code={country} name={c.name} places={c.places} shareable={false} mapClassName="h-full" className="h-full !rounded-none !ring-0" />
      </div>
      <div className="pt-[5%] text-center text-[#2b0b2e]">
        <p className="font-serif text-[clamp(11px,4.2cqw,26px)] leading-none">{c.name}</p>
        <p className="mt-1 font-serif text-[clamp(7px,2cqw,13px)] italic text-[#8f7682]">where I’ve been</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3 · The calendar that remembers                                     */
/* ------------------------------------------------------------------ */

export function CalendarArt({ look }: { look: "photo" | "map" }) {
  const { calendar: cal, countryMaps } = useKeeps();
  const first = cal.firstWeekday;
  const days = cal.days;
  const cells = Array.from({ length: 42 }, (_, i) => i - first + 1);
  const mem = new Map(cal.memories.map((m) => [m.day, m]));
  const mapCode = Object.keys(countryMaps)[0] ?? "IT";
  const mapPins = (countryMaps[mapCode]?.places ?? []).map((p) => [p.lng, p.lat] as [number, number]);
  const showPhoto = look === "photo" && !!cal.photo;
  return (
    <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-[28px]" style={{ background: "radial-gradient(80% 70% at 50% 30%, #fbf7f2 0%, #e9e1d6 80%)" }}>
      <div className="relative w-[74%] bg-white shadow-[0_30px_50px_-24px_rgba(43,11,46,0.5),0_3px_8px_rgba(0,0,0,0.08)]">
        {/* wire binding */}
        <div className="absolute -top-2 left-0 right-0 flex justify-center gap-[3.5%]">
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} className="h-4 w-1.5 rounded-full bg-gradient-to-b from-[#bbb] to-[#777]" />
          ))}
        </div>
        <div className="relative aspect-[3/2] overflow-hidden">
          {showPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cal.photo!} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full p-[3%]" style={{ background: PAPER }}>
              <MiniCountry code={mapCode} pins={mapPins} />
            </div>
          )}
          {cal.caption && <div className="absolute bottom-2 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[clamp(6px,1.7cqw,10px)] font-semibold text-[#2b0b2e]">{cal.caption}</div>}
        </div>
        <div className="px-[5%] pb-[5%] pt-[4%] text-[#2b0b2e]">
          <div className="flex items-baseline justify-between">
            <p className="font-serif text-[clamp(14px,5.5cqw,32px)] leading-none">{cal.month}</p>
            <p className="text-[clamp(7px,2cqw,12px)] tracking-[0.2em] text-[#2b0b2e]/50">{cal.year}</p>
          </div>
          <div className="mt-[3%] grid grid-cols-7 gap-px text-[clamp(5px,1.5cqw,9px)]">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="pb-1 text-center font-semibold text-[#2b0b2e]/40">
                {d}
              </div>
            ))}
            {cells.slice(0, first + days > 35 ? 42 : 35).map((d, i) => {
              const m = d >= 1 && d <= days ? mem.get(d) : null;
              return (
                <div key={i} className={cn("aspect-square border-t border-[#2b0b2e]/8 p-[6%]", m && "bg-[#FA51A2]/10")}>
                  {d >= 1 && d <= days && (
                    <>
                      <p className={cn("leading-none", m && "font-bold text-[#FA51A2]")}>{d}</p>
                      {m && <p className="mt-[8%] line-clamp-2 font-serif text-[0.85em] italic leading-tight">{m.text}</p>}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4 · Encore stubs                                                    */
/* ------------------------------------------------------------------ */

const TONES: Record<string, { bg: string; ink: string; accent: string }> = {
  pink: { bg: "#FA51A2", ink: "#ffffff", accent: "#ffd1e8" },
  orange: { bg: "#FB7822", ink: "#ffffff", accent: "#ffe0c7" },
  plum: { bg: "#2b0b2e", ink: "#ffffff", accent: "#FA51A2" },
  blush: { bg: "#ffd1e8", ink: "#2b0b2e", accent: "#FA51A2" },
};

function Stub({ e, className, style }: { e: KeepsakesData["events"][number]; className?: string; style?: React.CSSProperties }) {
  const t = TONES[e.tone];
  // The torn, perforated left edge, cut out with a mask.
  const mask = "radial-gradient(circle at 0 6px, transparent 3px, #000 3.5px) 0 0 / 100% 12px repeat-y";
  return (
    <div className={cn("flex w-[230px] overflow-hidden rounded-r-xl shadow-[0_14px_30px_-12px_rgba(43,11,46,0.6)]", className)} style={{ ...style, background: t.bg, color: t.ink, WebkitMask: mask, mask }}>
      <div className="flex-1 px-4 py-3">
        <p className="text-[8px] font-bold uppercase tracking-[0.24em]" style={{ color: t.accent }}>
          {e.kind} · {e.city}
        </p>
        <p className="mt-1 font-serif text-[17px] leading-tight">{e.title}</p>
        <p className="text-[9px] opacity-75">{e.venue}</p>
        <p className="mt-2 font-serif text-[10px] italic leading-snug opacity-90">{e.line}</p>
      </div>
      <div className="flex w-[64px] flex-col items-center justify-center border-l border-dashed px-1 text-center" style={{ borderColor: `${t.ink}55` }}>
        <p className="text-[7px] font-bold uppercase tracking-[0.2em] opacity-70">Seat</p>
        <p className="text-[9px] font-semibold leading-tight">{e.seat}</p>
        <p className="mt-2 text-[9px] font-semibold tabular-nums">{e.date}</p>
        <p className="mt-1 text-[9px]" style={{ color: t.accent }}>
          {"★".repeat(e.rating)}
        </p>
      </div>
    </div>
  );
}

export function StubsArt({ format }: { format: "magnets" | "framed" }) {
  const { events: EVENTS } = useKeeps();
  if (format === "framed") {
    return (
      <Framed frame="black" ratio="4/5">
        <div className="flex h-full flex-col items-center justify-center gap-[3%] [zoom:0.62]">
          {EVENTS.map((e, i) => (
            <Stub key={e.title} e={e} style={{ transform: `rotate(${[-2, 1.5, -1, 2][i]}deg)` }} />
          ))}
        </div>
      </Framed>
    );
  }
  // On the fridge: brushed steel, stubs as acrylic magnets.
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px]" style={{ background: "linear-gradient(100deg,#e9ebee 0%,#f7f8f9 35%,#dfe2e6 60%,#f3f4f6 100%)" }}>
      <div className="absolute inset-y-0 right-[6%] w-[3%] rounded-full bg-gradient-to-r from-[#c9ccd1] to-[#eef0f2] shadow-inner" />
      {EVENTS.map((e, i) => (
        <Stub
          key={e.title}
          e={e}
          className="absolute ring-1 ring-white/50"
          style={{ left: ["8%", "22%", "6%", "26%"][i], top: ["9%", "31%", "53%", "73%"][i], transform: `rotate(${[-6, 4, -3, 5][i]}deg)` }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5 · Postcards from your past                                        */
/* ------------------------------------------------------------------ */

export function PostcardsArt({ side, index }: { side: "front" | "back"; index: number }) {
  const { postcards: POSTCARDS } = useKeeps();
  const p = POSTCARDS[Math.min(index, POSTCARDS.length - 1)];
  return (
    <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-[28px]" style={{ background: "linear-gradient(160deg,#cdb89b 0%,#b89c78 100%)" }}>
      {/* the other cards, underneath */}
      {POSTCARDS.filter((q) => q !== p).map((q, i) => (
        <div key={q.place} className="absolute aspect-[3/2] w-[70%] bg-white p-[2%] shadow-lg" style={{ transform: `rotate(${i ? 9 : -8}deg) translate(${i ? 10 : -12}%, ${i ? 14 : -16}%)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={q.photo} alt="" className="h-full w-full object-cover" />
        </div>
      ))}
      <div className="relative aspect-[3/2] w-[78%] bg-[#fffdf8] shadow-[0_24px_40px_-16px_rgba(0,0,0,0.55)] [perspective:900px]" style={{ transform: "rotate(-2deg)" }}>
        {side === "front" ? (
          <div className="h-full w-full p-[2.5%]">
            <div className="relative h-full w-full overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo} alt="" className="h-full w-full object-cover" />
              <p className="absolute bottom-[6%] left-[5%] font-serif text-[clamp(12px,4.6cqw,30px)] italic leading-none text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">{p.place}</p>
            </div>
          </div>
        ) : (
          <div className="grid h-full w-full grid-cols-2 gap-[4%] p-[5%] text-[#2b0b2e]">
            <p className="font-serif text-[clamp(8px,2.5cqw,15px)] italic leading-snug">{p.note}</p>
            <div className="relative border-l border-[#2b0b2e]/15 pl-[8%]">
              {/* stamp in the country's colours, and the postmark of the day */}
              <div className="ml-auto flex h-[34%] w-[38%] flex-col overflow-hidden rounded-sm border-[3px] border-dotted border-white shadow" style={{ background: `linear-gradient(90deg, ${p.colors[0]} 33%, ${p.colors[1]} 33% 66%, ${p.colors[2]} 66%)` }} />
              <div className="absolute right-[18%] top-[14%] flex h-[30%] w-[30%] items-center justify-center rounded-full border-2 border-[#2b0b2e]/45 text-center text-[clamp(4px,1.2cqw,8px)] font-bold uppercase leading-tight text-[#2b0b2e]/55" style={{ transform: "rotate(-14deg)" }}>
                {p.place}
                <br />
                {p.date}
              </div>
              <div className="mt-[18%] space-y-[10%]">
                <p className="border-b border-[#2b0b2e]/20 pb-1 font-serif text-[clamp(8px,2.6cqw,16px)] italic">To {p.to}</p>
                <p className="border-b border-[#2b0b2e]/20 pb-3" />
                <p className="border-b border-[#2b0b2e]/20 pb-3" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6 · Our World (two people, one map)                                 */
/* ------------------------------------------------------------------ */

export function OurWorldArt() {
  const { world: WORLD, friend, name: NAME } = useKeeps();
  const FRIEND = friend ?? { name: "a friend", codes: [] };
  const land = useLand();
  const W = 600;
  const H = 330;
  const shapes = useMemo(() => {
    if (!land.length) return [];
    const path = geoPath(geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "FeatureCollection", features: land }));
    return land.map((f, i) => ({ f, i, d: path(f) ?? "" }));
  }, [land]);
  const me = new Set(WORLD);
  const her = new Set(FRIEND.codes);
  const both = WORLD.filter((c) => her.has(c)).length;
  return (
    <div className="flex h-full w-full flex-col text-[#2b0b2e]">
      <p className="text-center font-serif text-[clamp(11px,4cqw,26px)] leading-none">
        {NAME} <span className="italic text-[#FA51A2]">&amp;</span> {FRIEND.name}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-[4%] w-full">
        {shapes.map((s) => {
          const c = s.f.code ?? "";
          const a = me.has(c);
          const b = her.has(c);
          return <path key={s.i} d={s.d} fill={a && b ? PLUM : a ? PINK : b ? ORANGE : "#ece5dc"} stroke="#fffdfa" strokeWidth={0.35} />;
        })}
      </svg>
      <div className="mt-auto flex items-center justify-center gap-[5%] pt-[3%] text-[clamp(6px,1.7cqw,10px)] uppercase tracking-[0.18em] text-[#2b0b2e]/60">
        <span className="flex items-center gap-1">
          <i className="inline-block h-2 w-2 rounded-full" style={{ background: PINK }} /> {NAME}
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-2 w-2 rounded-full" style={{ background: ORANGE }} /> {FRIEND.name}
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-2 w-2 rounded-full" style={{ background: PLUM }} /> {both} together
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7 · Pocket atlas (a magnet for every country)                       */
/* ------------------------------------------------------------------ */

function useShape(code: string) {
  const [s, setS] = useState<CountryShapes | null>(null);
  useEffect(() => {
    fetch(`/data/shapes/${code}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setS)
      .catch(() => {});
  }, [code]);
  return s;
}

/** A country's outline, small, with your places as dots. */
export function MiniCountry({ code, pins = [], ink = PLUM }: { code: string; pins?: [number, number][]; ink?: string }) {
  const s = useShape(code);
  const { d, pts } = useMemo(() => {
    if (!s) return { d: "", pts: [] as [number, number][] };
    // The main land only (no far islands across the date line, no Azores): it fills the magnet.
    const polys = s.shape.type === "Polygon" ? [s.shape.coordinates] : s.shape.coordinates;
    const areas = polys.map((c) => geoArea({ type: "Polygon", coordinates: c }));
    const big = Math.max(...areas);
    const main: GeoJSON.MultiPolygon = { type: "MultiPolygon", coordinates: polys.filter((_, i) => areas[i] >= big * 0.15) };
    const proj = geoMercator().fitExtent([[10, 10], [90, 90]], main);
    return { d: geoPath(proj)(main) ?? "", pts: pins.map((p) => proj(p)).filter((p): p is [number, number] => !!p) };
  }, [s, pins]);
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <path d={d} fill={ink} />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.6} fill={PINK} stroke="#fff" strokeWidth={1} />
      ))}
    </svg>
  );
}

export function PocketAtlasArt({ finish }: { finish: "paper" | "night" }) {
  const { magnets: MAGNETS } = useKeeps();
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px]" style={{ background: "linear-gradient(100deg,#e9ebee 0%,#f7f8f9 35%,#dfe2e6 60%,#f3f4f6 100%)" }}>
      <div className="grid h-full grid-cols-3 content-center gap-[5%] px-[11%]">
        {MAGNETS.map((m, i) => (
          <div
            key={m.code}
            className="flex aspect-square flex-col rounded-[14%] p-[9%] shadow-[0_10px_18px_-8px_rgba(43,11,46,0.5),inset_0_1px_0_rgba(255,255,255,0.6)]"
            style={{ background: finish === "night" ? "linear-gradient(160deg,#4a1450,#2b0b2e)" : PAPER, transform: `rotate(${[-3, 2, -1, 3, -2, 1, 2, -3, 1][i]}deg)` }}
          >
            <div className="min-h-0 flex-1">
              <MiniCountry code={m.code} ink={finish === "night" ? "#ffd1e8" : PLUM} />
            </div>
            <p className={cn("mt-[6%] text-center text-[clamp(5px,1.5cqw,9px)] font-bold uppercase tracking-[0.14em]", finish === "night" ? "text-white/80" : "text-[#2b0b2e]/70")}>
              {countryByCode(m.code)?.name} · {m.year}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
