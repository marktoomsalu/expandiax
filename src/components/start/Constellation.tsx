"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { tapLight, tapSuccess } from "@/lib/haptics";

// The first screen: a night sky. You draw anything with a finger, it
// becomes a constellation, and each star lights up as a memory, trips and
// events mixed ("every memory is a star"). Later the real ones, found in
// your photos, become your real constellation.

type Pt = { x: number; y: number };
type Memory = { src: string; label: string; tag: string };

// Demo memories (stock photos: public/site/photos, public/site/events).
const MEMORIES: Memory[] = [
  { src: "/site/events/e02.jpg", label: "Front row", tag: "🎵 2019" },
  { src: "/site/photos/IS.jpg", label: "Iceland", tag: "✈️ 2022" },
  { src: "/site/events/e06.jpg", label: "The derby", tag: "⚽ 2024" },
  { src: "/site/photos/TH.jpg", label: "Thailand", tag: "✈️ 2023" },
  { src: "/site/events/e15.jpg", label: "Festival", tag: "🎪 2025" },
  { src: "/site/photos/PE.jpg", label: "Peru", tag: "✈️ 2021" },
];

// The hint, if nothing is drawn yet: a little star shape, drawn by itself.
const DEMO: Pt[] = [
  [0.3, 0.42],
  [0.42, 0.3],
  [0.5, 0.4],
  [0.62, 0.28],
  [0.72, 0.44],
  [0.58, 0.56],
  [0.42, 0.52],
].map(([x, y]) => ({ x, y }));

function lengthOf(path: Pt[]) {
  let n = 0;
  for (let i = 1; i < path.length; i++) n += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return n;
}

/** Points evenly along a path (by distance), ends included. */
function along(path: Pt[], k: number): Pt[] {
  const total = lengthOf(path);
  if (path.length < 2 || total === 0) return path.slice(0, 1);
  const out: Pt[] = [path[0]];
  let want = total / (k - 1);
  let walked = 0;
  for (let i = 1; i < path.length && out.length < k - 1; i++) {
    const a = path[i - 1];
    const b = path[i];
    let seg = Math.hypot(b.x - a.x, b.y - a.y);
    let from = a;
    while (walked + seg >= want && out.length < k - 1) {
      const t = (want - walked) / seg;
      const p = { x: from.x + (b.x - from.x) * t, y: from.y + (b.y - from.y) * t };
      out.push(p);
      seg -= Math.hypot(p.x - from.x, p.y - from.y);
      from = p;
      walked = 0;
      want = total / (k - 1);
    }
    walked += seg;
  }
  out.push(path[path.length - 1]);
  return out;
}

export function Constellation({ onStart, signInHref = "/sign-in" }: { onStart: () => void; signInHref?: string }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [stars, setStars] = useState<Pt[]>([]);
  const [lit, setLit] = useState(0);
  const [done, setDone] = useState(false);
  const [touched, setTouched] = useState(false);
  const path = useRef<Pt[]>([]);
  const drawing = useRef(false);
  const fade = useRef(1); // the drawn line, fading once it's a constellation
  const rise = useRef(0); // at the end, the constellation gliding up above the welcome, 0..1
  const demo = useRef(0); // the hint's progress, 0..1

  // Fit the sky to the screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The background stars, fixed for the screen.
  const dust = useRef<{ x: number; y: number; r: number; p: number }[]>([]);
  useEffect(() => {
    dust.current = Array.from({ length: Math.round((size.w * size.h) / 2600) }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.2, p: Math.random() * Math.PI * 2 }));
  }, [size.w, size.h]);

  // Draw the sky, the line, the constellation, every frame.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !size.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    let raf = 0;
    const t0 = performance.now();
    const frame = (t: number) => {
      const s = (t - t0) / 1000;
      g.clearRect(0, 0, size.w, size.h);
      // Twinkling sky.
      for (const d of dust.current) {
        g.globalAlpha = reduce ? 0.5 : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(s * 1.6 + d.p));
        g.fillStyle = "#ffe9f4";
        g.beginPath();
        g.arc(d.x * size.w, d.y * size.h, d.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // The hint: a glowing point drawing a little shape, until they touch.
      if (!touched && !stars.length && !reduce) {
        demo.current = (s % 4) / 3; // 3 s drawing, 1 s rest
        const pts = DEMO.map((p) => ({ x: p.x * size.w, y: p.y * size.h }));
        const shown = along(pts, 40).slice(0, Math.max(2, Math.round(Math.min(1, demo.current) * 40)));
        line(g, shown, 0.35, 2);
        const tip = shown[shown.length - 1];
        if (demo.current <= 1) glow(g, tip, 6, 0.9);
      }

      // What they're drawing (or just drew, fading).
      if (path.current.length > 1 && fade.current > 0) {
        line(g, path.current, fade.current, 3);
        if (!drawing.current && stars.length) fade.current = Math.max(0, fade.current - 0.02);
      }

      // The constellation: thin lines between the stars that have lit, and the stars.
      if (stars.length) {
        if (done && rise.current < 1) rise.current = Math.min(1, rise.current + (reduce ? 1 : 0.022));
        const e = 1 - Math.pow(1 - rise.current, 3);
        // Each star from where it was drawn to its place above the welcome.
        const at = (p: Pt) => ({ x: p.x + (fit.x + (p.x - fit.cx) * fit.s - p.x) * e, y: p.y + (fit.y + (p.y - fit.cy) * fit.s - p.y) * e });
        g.strokeStyle = "rgba(255,209,232,0.45)";
        g.lineWidth = 1;
        g.setLineDash([3, 5]);
        g.beginPath();
        stars.slice(0, Math.max(1, lit)).map(at).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
        g.setLineDash([]);
        stars.forEach((p, i) => {
          if (i >= lit) return;
          glow(g, at(p), 4 + (reduce ? 0 : Math.sin(s * 2 + i) * 1), 1);
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, stars, lit, touched, reduce, done]);

  // Light the stars one by one, each with a little tap; then the welcome.
  useEffect(() => {
    if (!stars.length) return;
    let i = 0;
    const t = setInterval(
      () => {
        i += 1;
        setLit(i);
        tapLight();
        if (i >= stars.length) {
          clearInterval(t);
          setTimeout(() => {
            tapSuccess();
            setDone(true);
          }, 1300);
        }
      },
      reduce ? 90 : 210
    );
    return () => clearInterval(t);
  }, [stars, reduce]);

  const point = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function down(e: React.PointerEvent) {
    if (stars.length) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setTouched(true);
    drawing.current = true;
    fade.current = 1;
    path.current = [point(e)];
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    const p = point(e);
    const last = path.current[path.current.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 3) path.current.push(p);
  }
  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    const len = lengthOf(path.current);
    // A tap or a tiny scribble: not yet a constellation.
    if (len < 70) {
      path.current = [];
      return;
    }
    const k = Math.max(6, Math.min(14, Math.round(len / 45)));
    setStars(along(path.current, k));
  }

  const skip = useCallback(() => {
    // No drawing: a constellation of its own, straight away.
    const pts = DEMO.map((p) => ({ x: p.x * size.w, y: p.y * size.h }));
    setTouched(true);
    setStars(along(pts, 10));
  }, [size]);

  function again() {
    path.current = [];
    setStars([]);
    setLit(0);
    setDone(false);
    setTouched(false);
    rise.current = 0;
  }

  // Where the constellation goes at the end: up, above the welcome, fitted.
  const fit = (() => {
    if (!stars.length) return { x: 0, y: 0, cx: 0, cy: 0, s: 1 };
    const xs = stars.map((p) => p.x);
    const ys = stars.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const sc = Math.min(1, (size.w * 0.62) / Math.max(1, x1 - x0), (size.h * 0.3) / Math.max(1, y1 - y0));
    return { x: size.w / 2, y: size.h * 0.27, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s: sc };
  })();

  // Memory cards beside some of the stars: pushed outward from the drawing, never on top of each other.
  const CARD = 62;
  const cards: { i: number; star: number; x: number; y: number; m: Memory; tilt: number }[] = [];
  if (stars.length && size.w) {
    const cx = stars.reduce((a, p) => a + p.x, 0) / stars.length;
    const cy = stars.reduce((a, p) => a + p.y, 0) / stars.length;
    const n = Math.min(MEMORIES.length, stars.length - 1);
    const taken: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const star = Math.min(stars.length - 1, Math.round(((i + 0.5) * stars.length) / n));
      const p = stars[star];
      const d = Math.hypot(p.x - cx, p.y - cy) || 1;
      let x = p.x + ((p.x - cx) / d) * 26 - CARD / 2;
      let y = p.y + ((p.y - cy) / d) * 26 - CARD * 0.65;
      x = Math.max(6, Math.min(size.w - CARD - 6, x));
      y = Math.max(6, Math.min(size.h - CARD * 1.4 - 6, y));
      if (taken.some((t) => Math.abs(t.x - x) < CARD + 4 && Math.abs(t.y - y) < CARD * 1.35)) continue;
      taken.push({ x, y });
      cards.push({ i, star, x, y, m: MEMORIES[i], tilt: i % 2 ? 5 : -5 });
    }
  }

  return (
    <div className="relative flex h-full min-h-[100dvh] w-full flex-col overflow-hidden bg-[radial-gradient(120%_80%_at_50%_20%,#3a1240_0%,#2b0b2e_40%,#12041a_100%)] text-white">
      <div
        ref={box}
        className="absolute inset-0 touch-none select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        aria-label="Draw anything to make your constellation"
        role="img"
      >
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" style={{ width: size.w, height: size.h }} />
        <AnimatePresence>
          {cards.map(
            (c) =>
              lit > c.star && (
                <motion.div
                  key={c.i}
                  className="pointer-events-none absolute"
                  style={{ left: c.x, top: c.y, rotate: c.tilt, width: CARD }}
                  initial={{ opacity: 0, scale: 0.3, y: 10 }}
                  animate={done ? { opacity: 0, scale: 0.7, y: -12 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 22 }}
                >
                  <div className="rounded-[10px] bg-white p-[4px] pb-[6px] shadow-[0_12px_26px_-10px_rgba(0,0,0,0.8)]">
                    <div className="relative aspect-square overflow-hidden rounded-[7px]">
                      <Image src={c.m.src} alt="" fill sizes="80px" className="object-cover" />
                    </div>
                    <p className="mt-[3px] truncate px-[2px] text-[9px] font-semibold leading-tight text-[#2b0b2e]">{c.m.label}</p>
                    <p className="px-[2px] text-[8px] leading-tight text-[#2b0b2e]/55">{c.m.tag}</p>
                  </div>
                </motion.div>
              )
          )}
        </AnimatePresence>
      </div>

      {/* Before: what to do. */}
      <AnimatePresence>
        {!stars.length && (
          <motion.div className="pointer-events-none relative z-10 px-6 pt-[calc(env(safe-area-inset-top)+4.5rem)] text-center" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4 }}>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ffd1e8]/60">Every memory is a star</p>
            <p className="mt-3 font-serif text-[2rem] leading-[1.1]">
              Draw anything.
              <br />
              <span className="italic text-[#FA51A2]">Make it yours.</span>
            </p>
            <p className="mt-3 text-sm text-white/55">A line, a heart, your initial.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* After: the welcome. */}
      <AnimatePresence>
        {done && (
          <motion.div className="relative z-10 mt-auto flex flex-col items-center px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] text-center" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <div className="pointer-events-none absolute inset-x-0 -top-24 bottom-0 bg-gradient-to-t from-[#12041a] via-[#12041a]/85 to-transparent" aria-hidden />
            <div className="relative flex flex-col items-center">
              <Image src="/wordmark.svg" alt="ExpandiaX" width={1780} height={522} priority className="h-8 w-auto" />
              <p className="mt-4 font-serif text-2xl leading-snug">
                Your world, <span className="italic">remembered.</span>
              </p>
              <p className="mt-2 max-w-xs text-sm text-white/60">Trips, concerts, matches, festivals. Let&rsquo;s find yours.</p>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onStart} className="btn-accent mt-7 px-8">
                Start my journey
              </motion.button>
              <Link href={signInHref} className="mt-4 text-sm text-white/60 hover:text-white">
                I already have an account
              </Link>
              <button type="button" onClick={again} className="mt-3 flex items-center gap-1 text-xs text-white/40 hover:text-white">
                <RotateCcw size={12} aria-hidden /> Draw again
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Always a way past it. */}
      {!done && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-sm">
          <Link href={signInHref} className="text-white/55 hover:text-white">
            I have an account
          </Link>
          {!stars.length && (
            <button type="button" onClick={skip} className="text-white/55 hover:text-white">
              Skip
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function line(g: CanvasRenderingContext2D, pts: Pt[], alpha: number, width: number) {
  if (pts.length < 2) return;
  g.save();
  g.globalAlpha = alpha;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.shadowColor = "#FA51A2";
  g.shadowBlur = 14;
  const grad = g.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
  grad.addColorStop(0, "#FA51A2");
  grad.addColorStop(1, "#FB7822");
  g.strokeStyle = grad;
  g.lineWidth = width;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.stroke();
  g.restore();
}

function glow(g: CanvasRenderingContext2D, p: Pt, r: number, alpha: number) {
  g.save();
  g.globalAlpha = alpha;
  const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,209,232,0.9)");
  grad.addColorStop(0.6, "rgba(250,81,162,0.35)");
  grad.addColorStop(1, "rgba(250,81,162,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
