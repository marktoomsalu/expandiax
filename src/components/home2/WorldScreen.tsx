"use client";

import { useEffect, useRef, useState } from "react";
import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { RotateCcw } from "lucide-react";
import { COUNTRIES, countryByCode } from "@/lib/countries";
import { loadLand, SAMPLE_CODES, SAMPLE_HOME, type Land } from "./world";

const CONTINENTS = new Set(SAMPLE_CODES.map((c) => countryByCode(c)?.continent)).size;
const PCT = Math.round((SAMPLE_CODES.length / COUNTRIES.length) * 1000) / 10;

/**
 * "My World" as the app shows it: your countries on a turning globe (home in
 * pink, the rest in orange), lighting up one by one as the world is saved.
 * Drawn on a 2D canvas, no 3D library: light enough for any phone. Drag to spin.
 */
export function WorldScreen({ onAgain }: { onAgain?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [land, setLand] = useState<Land[]>([]);
  const [lit, setLit] = useState(0);

  useEffect(() => {
    loadLand().then(setLand).catch(() => {});
  }, []);

  // Light the countries up one by one.
  useEffect(() => {
    if (!land.length) return;
    setLit(0);
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      setLit(n);
      if (n >= SAMPLE_CODES.length) clearInterval(t);
    }, 70);
    return () => clearInterval(t);
  }, [land]);

  const litRef = useRef(0);
  litRef.current = lit;

  useEffect(() => {
    const el = canvas.current;
    if (!el || !land.length) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let size = 0;
    const fit = () => {
      size = el.clientWidth;
      el.width = size * dpr;
      el.height = size * dpr;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);

    const proj = geoOrthographic().clipAngle(90).precision(0.6);
    const path = geoPath(proj, ctx);
    const grat = geoGraticule10();
    let lambda = 40; // start over the Atlantic: home (Canada) and Europe in view
    let drag: number | null = null;
    let seen = true;
    let raf = 0;
    let last = 0;

    const draw = () => {
      const r = size / 2 - 6;
      proj.scale(r).translate([size / 2, size / 2]).rotate([lambda, -18]);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      // glow
      const halo = ctx.createRadialGradient(size / 2, size / 2, r * 0.9, size / 2, size / 2, r * 1.08);
      halo.addColorStop(0, "rgba(250,81,162,0.35)");
      halo.addColorStop(1, "rgba(250,81,162,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);
      // ocean
      const sea = ctx.createRadialGradient(size * 0.38, size * 0.34, r * 0.1, size / 2, size / 2, r);
      sea.addColorStop(0, "#3a1846");
      sea.addColorStop(1, "#14081b");
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.fillStyle = sea;
      ctx.fill();
      ctx.beginPath();
      path(grat);
      ctx.strokeStyle = "rgba(255,209,232,0.06)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
      // land
      const on = new Set(SAMPLE_CODES.slice(0, litRef.current));
      for (const f of land) {
        ctx.beginPath();
        path(f);
        const code = f.code ?? "";
        ctx.fillStyle = !on.has(code) ? "rgba(255,209,232,0.17)" : code === SAMPLE_HOME ? "#FA51A2" : "#FB7822";
        ctx.fill();
        ctx.strokeStyle = "rgba(20,8,27,0.7)";
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }
      // a soft light from the top left
      const shine = ctx.createRadialGradient(size * 0.32, size * 0.28, 0, size * 0.32, size * 0.28, r * 1.2);
      shine.addColorStop(0, "rgba(255,255,255,0.10)");
      shine.addColorStop(1, "rgba(255,255,255,0)");
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.fillStyle = shine;
      ctx.fill();
    };

    const tick = (t: number) => {
      if (seen && drag === null) lambda -= Math.min(50, t - (last || t)) * 0.012;
      last = t;
      if (seen) draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(el);

    const down = (e: PointerEvent) => {
      drag = e.clientX;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (drag === null) return;
      lambda += (e.clientX - drag) * 0.5;
      drag = e.clientX;
    };
    const up = () => (drag = null);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [land]);

  return (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#2b0b2e_0%,#1a0820_45%,#12041a_100%)] px-[5cqw] pt-[15cqw] text-white">
      <p className="text-[2.6cqw] font-bold uppercase tracking-[0.2em] text-[#ffd1e8]/60">My World</p>
      <p className="mt-[1cqw] font-serif text-[7.4cqw] leading-[1.05]">
        <span className="tabular-nums">{lit}</span> of 196 countries.
      </p>
      <canvas ref={canvas} className="mx-auto mt-[3cqw] aspect-square w-[92%] cursor-grab touch-pan-y active:cursor-grabbing" aria-label="Your countries on a globe. Drag to spin." />
      <div className="mt-[3cqw] grid grid-cols-3 gap-[2cqw]">
        {[
          [String(SAMPLE_CODES.length), "Countries"],
          [`${PCT}%`, "World explored"],
          [`${CONTINENTS}/6`, "Continents"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[3cqw] border border-white/10 bg-white/[0.05] px-[2cqw] py-[2.6cqw] text-center">
            <p className="font-serif text-[5.6cqw] leading-none">{v}</p>
            <p className="mt-[1cqw] text-[2.2cqw] font-semibold uppercase tracking-[0.08em] text-white/50">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-[3cqw] flex items-center justify-center gap-[3cqw] text-[2.6cqw] text-white/55">
        <span className="flex items-center gap-[1cqw]">
          <span className="h-[2cqw] w-[2cqw] rounded-full bg-[#FA51A2]" /> Home
        </span>
        <span className="flex items-center gap-[1cqw]">
          <span className="h-[2cqw] w-[2cqw] rounded-full bg-[#FB7822]" /> Been there
        </span>
      </div>
      <div className="mt-[4cqw] rounded-[3cqw] border border-white/10 bg-white/[0.04] p-[3cqw]">
        <p className="text-[2.3cqw] font-semibold uppercase tracking-[0.14em] text-white/45">Just added from your photos</p>
        <div className="mt-[2cqw] flex flex-wrap gap-[1.6cqw]">
          {["IS", "PE", "TH", "MA"].map((c) => (
            <span key={c} className="rounded-full bg-[#FB7822]/15 px-[2.4cqw] py-[1cqw] text-[2.8cqw] text-[#ffd1e8]">
              {countryByCode(c)?.flag} {countryByCode(c)?.name}
            </span>
          ))}
        </div>
      </div>
      {onAgain && (
        <button onClick={onAgain} className="mx-auto mb-[6cqw] mt-auto flex items-center gap-[1.2cqw] text-[2.8cqw] text-white/45 hover:text-white">
          <RotateCcw className="h-[3cqw] w-[3cqw]" aria-hidden /> Watch it find them again
        </button>
      )}
    </div>
  );
}
