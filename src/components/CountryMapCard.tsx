"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { fitCountry, inOrder, labelled, photoPins, routesPath, shapePaths, tripRoutes, type CountryShapes, type MapPlace } from "@/lib/countryMap";

const W = 400;
const H = 440;

const shapesCache = new Map<string, Promise<CountryShapes | null>>();
function loadShapes(code: string) {
  let p = shapesCache.get(code);
  if (!p) {
    p = fetch(`/data/shapes/${code.toUpperCase()}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    shapesCache.set(code, p);
  }
  return p;
}

/**
 * A country, as a map worth sharing: its outline glowing on ExpandiaX purple,
 * your places on it (your own photos as pins), and the line of your journey
 * drawing itself in the order you first went. Tap a place to see it.
 * `share` is the share button; `streetMap` the plain map, behind a toggle.
 */
export function CountryMapCard({
  code,
  name,
  flag,
  places,
  summary,
  share,
  streetMap,
  className,
}: {
  code: string;
  name: string;
  flag: string;
  places: MapPlace[];
  summary: string;
  share?: React.ReactNode;
  streetMap?: React.ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [shapes, setShapes] = useState<CountryShapes | null>(null);
  const [seen, setSeen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [street, setStreet] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (seen) loadShapes(code).then(setShapes);
  }, [seen, code]);

  const drawn = useMemo(() => {
    if (!shapes) return null;
    const ordered = inOrder(places);
    const proj = fitCountry(shapes, ordered, W, H, 46);
    const pts = ordered.map((p) => {
      const xy = proj([p.lng, p.lat]) ?? [W / 2, H / 2];
      return { ...p, x: xy[0], y: xy[1] };
    });
    // Photos as pins for the busiest places (never on top of each other); the rest are dots.
    const pin = pts.length > 8 ? 30 : 38;
    const pins = photoPins(pts, pin * (W / 360));
    return {
      ...shapePaths(shapes, proj),
      journey: routesPath(tripRoutes(pts).map((r) => r.map((p) => [p.x, p.y] as [number, number]))),
      pts,
      photoPins: pins,
      pin,
      labels: labelled(
        pts.map((p) => ({ x: p.x, y: p.y, name: p.name, weight: p.trips + (p.lived ? 2 : 0) })),
        W,
        6.1,
        14,
        pins.size ? pin / 2 + 5 : 10
      ),
    };
  }, [shapes, places]);

  const sel = picked != null && drawn ? drawn.pts[picked] : null;

  return (
    <div ref={box} className={cn("overflow-hidden rounded-[28px] bg-[#2b0b2e] text-white shadow-[0_30px_60px_-30px_rgba(43,11,46,0.6)]", className)}>
      <div className="relative bg-[radial-gradient(90%_70%_at_50%_45%,#5a1650_0%,#2b0b2e_55%,#160620_100%)]">
        {/* Title */}
        <div className="relative z-10 px-5 pt-5">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#ffd1e8]/70">Your {name}</p>
          <p className="mt-1 font-serif text-3xl leading-none">
            <span aria-hidden className="mr-2 text-[0.8em]">
              {flag}
            </span>
            {name}
          </p>
          <p className="mt-1.5 text-sm text-white/70">{summary}</p>
        </div>

        {street && streetMap ? (
          <div className="px-3 pb-3 pt-4">{streetMap}</div>
        ) : (
          <div className="relative mx-auto aspect-[400/440] w-full">
            {drawn && (
              <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`Map of ${name} with ${drawn.pts.length} places`}>
                <defs>
                  <linearGradient id={`fill-${code}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FA51A2" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#FB7822" stopOpacity="0.14" />
                  </linearGradient>
                  <radialGradient id={`fade-${code}`} cx="50%" cy="50%" r="55%">
                    <stop offset="55%" stopColor="#fff" />
                    <stop offset="100%" stopColor="#000" />
                  </radialGradient>
                  <mask id={`edge-${code}`}>
                    <rect width={W} height={H} fill={`url(#fade-${code})`} />
                  </mask>
                </defs>
                {/* neighbours, fading out towards the edges */}
                <g mask={`url(#edge-${code})`}>
                  {drawn.neighbours.map((d, i) => (
                    <path key={i} d={d} fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.09)" strokeWidth={0.6} />
                  ))}
                </g>
                {/* the country, with a soft glow round its edge */}
                <path d={drawn.country} fill="none" stroke="rgba(250,81,162,0.25)" strokeWidth={7} strokeLinejoin="round" />
                <path d={drawn.country} fill={`url(#fill-${code})`} stroke="#ffd1e8" strokeOpacity={0.75} strokeWidth={1.1} strokeLinejoin="round" />
                {/* the journey, drawing itself */}
                {drawn.journey && (
                  <path
                    d={drawn.journey}
                    fill="none"
                    stroke="#FA51A2"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeDasharray="2600"
                    strokeDashoffset={seen ? 0 : 2600}
                    style={{ transition: "stroke-dashoffset 2.4s cubic-bezier(0.4,0,0.2,1) 0.3s", opacity: 0.9 }}
                  />
                )}
                {drawn.pts.map((p, i) =>
                  drawn.photoPins.has(p.name) ? null : (
                    <g key={p.name + i} onClick={() => setPicked(i === picked ? null : i)} className="cursor-pointer">
                      <circle cx={p.x} cy={p.y} r={9} fill="rgba(250,81,162,0.25)" />
                      <circle cx={p.x} cy={p.y} r={4.2} fill={p.lived ? "#FA51A2" : "#FB7822"} stroke="#fff" strokeWidth={1.4} />
                    </g>
                  )
                )}
                {drawn.labels.map((l) => (
                  <text
                    key={l.name}
                    x={l.x}
                    y={l.y + 4}
                    textAnchor={l.anchor}
                    fontSize={11.5}
                    fontWeight={600}
                    fill="#fff"
                    stroke="#2b0b2e"
                    strokeWidth={3}
                    style={{ paintOrder: "stroke", fontFamily: "Inter, system-ui, sans-serif" }}
                  >
                    {l.name}
                  </text>
                ))}
              </svg>
            )}
            {/* your own photos, as pins */}
            {drawn?.pts.map((p, i) =>
              drawn.photoPins.has(p.name) ? (
                <button
                  key={p.name + i}
                  onClick={() => setPicked(i === picked ? null : i)}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-2 border-white shadow-[0_6px_18px_-4px_rgba(250,81,162,0.7)] transition-transform duration-300",
                    picked === i ? "z-20 ring-4 ring-[#FA51A2]" : "z-10"
                  )}
                  style={{
                    left: `${(p.x / W) * 100}%`,
                    top: `${(p.y / H) * 100}%`,
                    width: drawn.pin,
                    height: drawn.pin,
                    animation: `pinIn 0.5s cubic-bezier(0.2,0.9,0.3,1.3) ${0.3 + i * 0.12}s both`,
                  }}
                  aria-label={p.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.photo!} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ) : null
            )}
            {sel && (
              <div className="absolute inset-x-4 bottom-3 z-30 flex items-center gap-3 rounded-2xl bg-white/95 p-2.5 pr-4 text-[#2b0b2e] shadow-xl">
                {sel.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sel.photo} alt="" className="h-11 w-11 rounded-xl object-cover" />
                ) : (
                  <span className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#FA51A2] to-[#FB7822]" />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-serif text-lg leading-tight">{sel.name}</span>
                  <span className="block text-xs text-[#2b0b2e]/60">
                    {sel.lived ? "Lived here · " : ""}
                    {sel.trips} {sel.trips === 1 ? "visit" : "visits"}
                    {sel.from ? ` · since ${sel.from.slice(0, 4)}` : ""}
                  </span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Share, and the plain map for the details */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-4 pb-4">
          {streetMap ? (
            <button onClick={() => setStreet((s) => !s)} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-white/70 transition hover:text-white">
              <MapIcon size={15} aria-hidden /> {street ? "Back to my map" : "Street map"}
            </button>
          ) : (
            <span />
          )}
          {share}
        </div>
      </div>
      <style>{`@keyframes pinIn{from{transform:translate(-50%,-50%) scale(0);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}`}</style>
    </div>
  );
}
