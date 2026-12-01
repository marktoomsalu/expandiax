"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { RotateCcw, Share2 } from "lucide-react";
import { COUNTRIES, countryByCode } from "@/lib/countries";
import { loadLand, type Land } from "./world";

const W = 960;
const H = 470;
const START = ["FR", "IT", "ES", "US"];

function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(
    mv,
    (v) => (suffix === "%" ? v.toFixed(1) : Math.round(v).toString()) + suffix
  );
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.6, ease: [0.2, 0.7, 0.2, 1] });
    return c.stop;
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

/**
 * Tap the countries you've been to and watch your world fill in, then save it
 * as a picture. Nothing is stored: it's a taste of the app, right on the page.
 */
export function TapYourWorld() {
  const [land, setLand] = useState<Land[]>([]);
  const [picked, setPicked] = useState<string[]>(START);
  const [last, setLast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadLand()
      .then(setLand)
      .catch(() => {});
  }, []);

  // Phone: open on Europe and the Atlantic, the middle of the map.
  useEffect(() => {
    const el = scroller.current;
    if (el && land.length && el.scrollWidth > el.clientWidth)
      el.scrollLeft = (el.scrollWidth - el.clientWidth) * 0.42;
  }, [land]);

  // Fit the land, not the whole sphere: bigger countries, easier to tap on a phone.
  const projection = useMemo(
    () =>
      land.length
        ? geoNaturalEarth1().fitExtent(
            [
              [4, 4],
              [W - 4, H - 4],
            ],
            { type: "FeatureCollection", features: land }
          )
        : geoNaturalEarth1().fitExtent(
            [
              [4, 4],
              [W - 4, H - 4],
            ],
            { type: "Sphere" }
          ),
    [land]
  );
  const path = useMemo(() => geoPath(projection), [projection]);
  const shapes = useMemo(
    () => land.map((f) => ({ f, d: path(f) ?? "" })),
    [land, path]
  );

  const set = new Set(picked);
  const continents = new Set(
    picked.map((c) => countryByCode(c)?.continent).filter(Boolean)
  ).size;
  const pct = (picked.length / COUNTRIES.length) * 100;

  function toggle(code?: string) {
    if (!code) return;
    setPicked((p) =>
      p.includes(code) ? p.filter((c) => c !== code) : [...p, code]
    );
    setLast(set.has(code) ? null : code);
  }

  async function save() {
    setSaving(true);
    try {
      const blob = await renderPoster(
        land,
        set,
        picked.length,
        pct,
        continents
      );
      const file = new File([blob], "my-world-expandiax.png", {
        type: "image/png",
      });
      const nav = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
      };
      if (nav.canShare?.({ files: [file] })) {
        await nav
          .share({
            files: [file],
            title: "My world",
            text: "My world on ExpandiaX",
          })
          .catch(() => {});
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  const lastCountry = last ? countryByCode(last) : null;

  return (
    <section
      className="relative bg-[#fbf5f0] px-4 py-20 text-[#2b0b2e] md:py-28"
      aria-labelledby="tap-h"
    >
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-[#FA51A2]">
            Try it right here
          </p>
          <h2
            id="tap-h"
            className="mx-auto mt-3 max-w-2xl font-serif text-[2.6rem] leading-[1.02] md:text-6xl"
          >
            Where have you been?{" "}
            <span className="italic text-[#FA51A2]">Tap it.</span>
          </h2>
        </div>

        <div className="relative mt-10 overflow-hidden rounded-[32px] bg-[#2b0b2e] p-3 shadow-[0_40px_80px_-30px_rgba(43,11,46,0.55)] md:p-6">
          <div
            aria-hidden
            className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FA51A2] opacity-20 blur-3xl"
          />
          <div
            aria-hidden
            className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#FB7822] opacity-15 blur-3xl"
          />

          {/* The numbers */}
          <div className="relative grid grid-cols-3 gap-2 text-center text-white">
            {[
              [<Counter key="c" value={picked.length} />, "countries"],
              [<Counter key="p" value={pct} suffix="%" />, "of the world"],
              [<Counter key="o" value={continents} />, "continents"],
            ].map(([v, l], i) => (
              <div
                key={i}
                className="rounded-2xl bg-white/[0.06] px-2 py-3 md:py-4"
              >
                <p className="font-serif text-3xl tabular-nums md:text-5xl">
                  {v}
                </p>
                <p className="mt-0.5 whitespace-nowrap text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/50 md:text-xs md:tracking-[0.18em]">
                  {l}
                </p>
              </div>
            ))}
          </div>

          <div className="relative mt-3">
            {/* On a phone the map is wider than the screen (bigger countries to tap); swipe across it. */}
            <div
              ref={scroller}
              className="-mx-3 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0"
            >
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-[190%] max-w-none touch-manipulation select-none md:w-full"
                role="group"
                aria-label="World map: tap a country to add it"
              >
                <defs>
                  <linearGradient id="lit" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FA51A2" />
                    <stop offset="100%" stopColor="#FB7822" />
                  </linearGradient>
                </defs>
                {shapes.map(({ f, d }, n) => {
                  const on = !!f.code && set.has(f.code);
                  return (
                    <path
                      key={`${f.id}-${n}`}
                      d={d}
                      onClick={() => toggle(f.code)}
                      fill={on ? "url(#lit)" : "rgba(255,209,232,0.16)"}
                      stroke={on ? "#ffd1e8" : "rgba(43,11,46,0.9)"}
                      strokeWidth={0.6}
                      className={
                        f.code
                          ? "cursor-pointer outline-none transition-[fill] duration-300 hover:fill-[rgba(255,209,232,0.32)]"
                          : ""
                      }
                      style={
                        on
                          ? {
                              filter:
                                "drop-shadow(0 0 6px rgba(250,81,162,0.6))",
                            }
                          : undefined
                      }
                      aria-label={f.properties.name}
                      aria-pressed={on}
                      role={f.code ? "button" : undefined}
                    />
                  );
                })}
              </svg>
            </div>
            <AnimatePresence>
              {lastCountry && (
                <motion.div
                  key={lastCountry.code}
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="pointer-events-none absolute left-3 top-3 rounded-full bg-white px-3 py-1.5 text-sm font-medium shadow-lg md:left-5 md:top-5"
                >
                  {lastCountry.flag} {lastCountry.name} added
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="relative mt-3 flex items-center justify-between gap-2">
            <button
              onClick={() => {
                setPicked([]);
                setLast(null);
              }}
              className="flex items-center gap-1.5 rounded-full px-3 py-2.5 text-sm text-white/60 transition hover:text-white"
            >
              <RotateCcw size={15} aria-hidden /> Start over
            </button>
            <button
              onClick={save}
              disabled={saving || picked.length === 0}
              className="flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FA51A2] to-[#FB7822] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#FA51A2]/30 transition active:scale-95 disabled:opacity-50"
            >
              <Share2 size={16} aria-hidden />
              {saving ? "Making it…" : "Save my map"}
            </button>
          </div>
        </div>
        <p className="mt-5 text-center text-sm text-[#2b0b2e]/55">
          <span className="md:hidden">
            Swipe across the map to reach the whole world.{" "}
          </span>
          In the app it remembers every one, with your trips, cities, photos and
          the years you went.
        </p>
      </div>
    </section>
  );
}

/** A 1080×1350 picture of the map, made for a story or a post. */
async function renderPoster(
  land: Land[],
  set: Set<string>,
  count: number,
  pct: number,
  continents: number
): Promise<Blob> {
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createRadialGradient(540, 1350, 100, 540, 900, 1100);
  bg.addColorStop(0, "#5a1650");
  bg.addColorStop(0.45, "#2b0b2e");
  bg.addColorStop(1, "#12041a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = "rgba(255,209,232,0.7)";
  ctx.font = "600 26px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("M Y   W O R L D", 540, 140);
  ctx.fillStyle = "#fff";
  ctx.font = "400 150px Fraunces, Georgia, serif";
  ctx.fillText(String(count), 540, 300);
  ctx.font = "italic 400 44px Fraunces, Georgia, serif";
  ctx.fillStyle = "#ffd1e8";
  ctx.fillText(
    `${count === 1 ? "country" : "countries"} · ${pct.toFixed(
      1
    )}% of the world · ${continents} ${
      continents === 1 ? "continent" : "continents"
    }`,
    540,
    372
  );

  const proj = geoNaturalEarth1().fitExtent(
    [
      [50, 450],
      [1030, 1000],
    ],
    { type: "Sphere" }
  );
  const p = geoPath(proj, ctx);
  const lit = ctx.createLinearGradient(0, 450, 1080, 1000);
  lit.addColorStop(0, "#FA51A2");
  lit.addColorStop(1, "#FB7822");
  for (const f of land) {
    const on = !!f.code && set.has(f.code);
    ctx.beginPath();
    p(f);
    ctx.fillStyle = on ? lit : "rgba(255,209,232,0.18)";
    ctx.shadowColor = on ? "rgba(250,81,162,0.7)" : "transparent";
    ctx.shadowBlur = on ? 14 : 0;
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#fff";
  ctx.font = "italic 400 54px Fraunces, Georgia, serif";
  ctx.fillText("Your world, remembered.", 540, 1180);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "500 28px Inter, sans-serif";
  ctx.fillText("expandiax.com", 540, 1240);

  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}
