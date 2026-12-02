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
  seconds = 40,
  facing = 0,
  className,
}: {
  size: number;
  texture?: string;
  lit?: string[];
  home?: string;
  seconds?: number;
  /** The longitude facing us when it starts turning. */
  facing?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [land, setLand] = useState<Land[]>([]);

  // Pause while off screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (strip.current) strip.current.style.animationPlayState = e.isIntersecting ? "running" : "paused";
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
    i.onload = () => setImg(i);
    loadLand().then(setLand).catch(() => {});
  }, [paint, texture]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img || !lit) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, TEX_W, TEX_H);
    ctx.drawImage(img, TEX_W, 0, TEX_W, TEX_H);
    const on = new Set(lit);
    const proj = geoEquirectangular().scale(TEX_W / (2 * Math.PI)).translate([TEX_W / 2, TEX_H / 2]);
    const path = geoPath(proj, ctx);
    for (const dx of [0, TEX_W]) {
      ctx.save();
      ctx.translate(dx, 0);
      for (const f of land) {
        const code = f.code ?? "";
        if (!on.has(code)) continue;
        ctx.beginPath();
        path(f);
        ctx.fillStyle = code === home ? "rgba(250,81,162,0.95)" : "rgba(251,120,34,0.92)";
        ctx.fill();
        ctx.strokeStyle = "rgba(10,8,6,0.55)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [img, land, lit, home]);

  // One copy of the picture is about π × the globe's width (so the middle
  // isn't stretched); a little north of the equator faces us.
  const copyW = Math.round(size * Math.PI);
  const copyH = copyW / 2;
  const top = -(copyH - size) / 2 + copyH * 0.07;
  // Start the turn part-way, so `facing` is in the middle of the window.
  const leftLon = facing - (size / copyW) * 180;
  const startAt = 1 - (((leftLon + 180) / 360) % 1 + 1) % 1;

  return (
    <div
      ref={box}
      className={cn("relative shrink-0 overflow-hidden rounded-full bg-[#0b1020]", className)}
      style={{ width: size, height: size, boxShadow: `0 0 ${Math.round(size * 0.18)}px rgba(45,212,197,0.45)` }}
    >
      <div ref={strip} className={cn(s.strip, "absolute left-0 flex")} style={{ top, width: copyW * 2, height: copyH, animationDuration: `${seconds}s`, animationDelay: `-${(startAt * seconds).toFixed(2)}s` }}>
        {lit ? (
          <canvas ref={canvas} width={TEX_W * 2} height={TEX_H} className="h-full w-full" />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={texture} alt="" className="h-full w-1/2 max-w-none" draggable={false} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={texture} alt="" className="h-full w-1/2 max-w-none" draggable={false} />
          </>
        )}
      </div>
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
