"use client";

import { useEffect, useRef, useState } from "react";
import { geoEquirectangular, geoPath } from "d3-geo";
import { cn } from "@/lib/utils";
import { loadLand, type Land } from "./world";
import s from "./home2.module.css";

const TEX_W = 1024;
const TEX_H = 512;

/**
 * A turning Earth with no 3D: the app's Earth picture (with your countries
 * painted on, when given) slides behind a round window shaded like a sphere.
 * Only a CSS transform moves it, and it stops while off screen, so it's smooth
 * on any phone. `size` in px.
 */
export function TextureGlobe({
  size,
  texture = "/site/earth-night.jpg",
  lit,
  home,
  colors,
  seconds = 40,
  facing = 0,
  className,
}: {
  size: number;
  texture?: string;
  lit?: string[];
  home?: string;
  /** A colour per country, instead of home pink / visited orange (World Connect: both, you, them). */
  colors?: Record<string, string>;
  seconds?: number;
  /** The longitude facing us when it starts turning. */
  facing?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [land, setLand] = useState<Land[]>([]);

  // Pause while off screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (strip.current)
        strip.current.style.animationPlayState = e.isIntersecting
          ? "running"
          : "paused";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // With countries to paint: draw the picture twice side by side, countries on top.
  const paint = !!lit;
  useEffect(() => {
    if (!paint) return;
    const i = new Image();
    i.src = texture;
    // Decode off the main thread first, so drawing it never stalls a scroll.
    i.decode().then(
      () => setImg(i),
      () => (i.onload = () => setImg(i))
    );
    loadLand()
      .then(setLand)
      .catch(() => {});
  }, [paint, texture]);

  // Paint only what's new: the picture once, then each newly lit country
  // (lighting up one at a time must not repaint the whole Earth each time).
  const painted = useRef<Set<string>>(new Set());
  const based = useRef(false);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img || !lit) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const want = new Set(lit);
    // Fewer countries than painted (a replay): start again from the picture.
    if (
      !based.current ||
      [...painted.current].some((code) => !want.has(code))
    ) {
      ctx.drawImage(img, 0, 0, TEX_W, TEX_H);
      ctx.drawImage(img, TEX_W, 0, TEX_W, TEX_H);
      painted.current = new Set();
      based.current = true;
    }
    if (!land.length) return;
    const fresh = land.filter(
      (f) => f.code && want.has(f.code) && !painted.current.has(f.code)
    );
    if (!fresh.length) return;
    const proj = geoEquirectangular()
      .scale(TEX_W / (2 * Math.PI))
      .translate([TEX_W / 2, TEX_H / 2]);
    const path = geoPath(proj, ctx);
    for (const dx of [0, TEX_W]) {
      ctx.save();
      ctx.translate(dx, 0);
      for (const f of fresh) {
        ctx.beginPath();
        path(f);
        ctx.fillStyle =
          colors?.[f.code!] ?? (f.code === home ? "rgba(250,81,162,0.95)" : "rgba(251,120,34,0.92)");
        ctx.fill();
        ctx.strokeStyle = "rgba(10,8,6,0.55)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const f of fresh) painted.current.add(f.code!);
  }, [img, land, lit, home, colors]);

  // One copy of the picture is about π × the globe's width (so the middle
  // isn't stretched); a little north of the equator faces us.
  const copyW = Math.round(size * Math.PI);
  const copyH = copyW / 2;
  const top = -(copyH - size) / 2 + copyH * 0.07;
  // Start the turn part-way, so `facing` is in the middle of the window.
  const leftLon = facing - (size / copyW) * 180;
  const startAt = 1 - (((((leftLon + 180) / 360) % 1) + 1) % 1);
  const spin = {
    animationDuration: `${seconds}s`,
    animationDelay: `-${(startAt * seconds).toFixed(2)}s`,
  };

  return (
    <div
      ref={box}
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full bg-[#0b1020]",
        className
      )}
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 ${Math.round(size * 0.18)}px rgba(45,212,197,0.45)`,
      }}
    >
      {lit ? (
        // The canvas itself slides: its layer is just its own 2048×512 bitmap,
        // not a screen-resolution copy of the whole strip.
        <canvas
          ref={(el) => {
            canvas.current = el;
            strip.current = el;
          }}
          width={TEX_W * 2}
          height={TEX_H}
          className={cn(s.strip, "absolute left-0 max-w-none")}
          style={{ top, width: copyW * 2, height: copyH, ...spin }}
        />
      ) : (
        <div
          ref={(el) => {
            strip.current = el;
          }}
          className={cn(s.strip, "absolute left-0 flex")}
          style={{ top, width: copyW * 2, height: copyH, ...spin }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={texture}
            alt=""
            className="h-full w-1/2 max-w-none"
            draggable={false}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={texture}
            alt=""
            className="h-full w-1/2 max-w-none"
            draggable={false}
          />
        </div>
      )}
      {/* Light from the top left, night at the edges: the sphere */}
      <div
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 34% 28%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 42%), radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.45) 74%, rgba(0,0,0,0.88) 100%)",
        }}
      />
    </div>
  );
}
