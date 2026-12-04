"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { tapLight, tapSuccess } from "@/lib/haptics";

// The first screen: the X of our logo, as two dotted lines. You trace them
// with a finger and the X fills in with trips and events, your world
// appearing under your finger. Done: it glows, rises, and the welcome
// comes in under it.

type Pt = { x: number; y: number };

// Demo photos (public/site/photos, public/site/events).
// Laid out 3 × 3 behind the X: its four ends and middle mix trips and events
// (Iceland and Greece, a match and a race, a concert in the middle).
const PHOTOS = ["/site/photos/IS.jpg", "/site/photos/TH.jpg", "/site/events/e06.jpg", "/site/photos/PE.jpg", "/site/events/e02.jpg", "/site/events/e15.jpg", "/site/events/e08.jpg", "/site/photos/MA.jpg", "/site/photos/GR.jpg"];
const SAMPLES = 36;
const ENOUGH = 0.86; // traced this much of both lines: done

export function TraceX({ onStart, signInHref = "/sign-in" }: { onStart: () => void; signInHref?: string }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);
  const covered = useRef<[boolean[], boolean[]]>([Array(SAMPLES).fill(false), Array(SAMPLES).fill(false)]);
  const last = useRef<Pt | null>(null);
  const finished = useRef<[boolean, boolean]>([false, false]);
  const collage = useRef<HTMLCanvasElement | null>(null);
  const lift = useRef(0); // at the end, the X rising above the welcome, 0..1

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The X: where it is, and its two lines.
  const geo = (() => {
    const s = Math.min(size.w * 0.62, size.h * 0.34);
    const cx = size.w / 2;
    const cy = size.h * 0.5;
    const width = s * 0.24;
    const a: [Pt, Pt] = [
      { x: cx - s / 2, y: cy - s / 2 },
      { x: cx + s / 2, y: cy + s / 2 },
    ];
    const b: [Pt, Pt] = [
      { x: cx + s / 2, y: cy - s / 2 },
      { x: cx - s / 2, y: cy + s / 2 },
    ];
    return { s, cx, cy, width, lines: [a, b] as [Pt, Pt][] };
  })();
  const sample = (l: [Pt, Pt], i: number): Pt => ({ x: l[0].x + ((l[1].x - l[0].x) * i) / (SAMPLES - 1), y: l[0].y + ((l[1].y - l[0].y) * i) / (SAMPLES - 1) });

  // The photos the X fills with, laid out once behind it.
  useEffect(() => {
    if (!size.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement("canvas");
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    collage.current = c;
    const { s, cx, cy } = geo;
    const x0 = cx - s / 2 - geo.width;
    const y0 = cy - s / 2 - geo.width;
    const span = s + geo.width * 2;
    const cell = span / 3;
    PHOTOS.forEach((src, i) => {
      const img = new window.Image();
      img.onload = () => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const k = Math.max(cell / img.width, cell / img.height);
        const w = img.width * k;
        const h = img.height * k;
        g.save();
        g.beginPath();
        g.rect(x0 + col * cell, y0 + row * cell, cell, cell);
        g.clip();
        g.drawImage(img, x0 + col * cell + (cell - w) / 2, y0 + row * cell + (cell - h) / 2, w, h);
        g.restore();
      };
      img.src = src;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h]);

  // Every frame: the dotted guide, what's traced (photos, glowing edge), the hint.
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
      const sec = (t - t0) / 1000;
      g.clearRect(0, 0, size.w, size.h);
      if (done && lift.current < 1) lift.current = Math.min(1, lift.current + (reduce ? 1 : 0.03));
      const e = 1 - Math.pow(1 - lift.current, 3);
      // Rising: just above the welcome, a little smaller.
      const dy = (size.h * 0.37 - geo.cy) * e;
      const sc = 1 - 0.1 * e;
      g.save();
      g.translate(geo.cx, geo.cy + dy);
      g.scale(sc, sc);
      g.translate(-geo.cx, -geo.cy);

      geo.lines.forEach((l, li) => {
        // The guide: a soft dotted track.
        g.save();
        g.strokeStyle = "rgba(255,209,232,0.22)";
        g.lineWidth = geo.width;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(l[0].x, l[0].y);
        g.lineTo(l[1].x, l[1].y);
        g.stroke();
        g.strokeStyle = "rgba(255,255,255,0.7)";
        g.lineWidth = 2.5;
        g.setLineDash([2, 10]);
        g.beginPath();
        g.moveTo(l[0].x, l[0].y);
        g.lineTo(l[1].x, l[1].y);
        g.stroke();
        g.restore();

        // Traced: the photos show through, with a pink glow. Each traced
        // run is one smooth stroke: first the glow, then the photos on top.
        const cov = covered.current[li];
        const runs: [number, number][] = [];
        for (let i = 0; i < SAMPLES; i++) {
          if (!cov[i]) continue;
          if (runs.length && runs[runs.length - 1][1] === i - 1) runs[runs.length - 1][1] = i;
          else runs.push([i, i]);
        }
        const pattern = collage.current ? g.createPattern(collage.current, "no-repeat") : null;
        pattern?.setTransform(new DOMMatrix().scale(1 / dpr, 1 / dpr));
        for (const [r0, r1] of runs) {
          const a = sample(l, r0);
          const b = sample(l, Math.max(r1, r0));
          for (const pass of ["glow", "photos"] as const) {
            g.save();
            g.lineCap = "round";
            g.lineWidth = geo.width;
            if (pass === "glow") {
              g.shadowColor = "#FA51A2";
              g.shadowBlur = done ? 28 + Math.sin(sec * 3) * 6 : 18;
              g.strokeStyle = "#FA51A2";
            } else g.strokeStyle = pattern ?? "#FA51A2";
            g.beginPath();
            g.moveTo(a.x, a.y);
            g.lineTo(b.x + (r1 === r0 ? 0.1 : 0), b.y);
            g.stroke();
            g.restore();
          }
        }
      });

      // The hint: a glowing fingertip sliding along the line still to trace.
      if (!done && !reduce) {
        const which = progress[0] < ENOUGH ? 0 : 1;
        const idle = !touched || which === 1;
        if (idle && progress[which] < 0.15) {
          const l = geo.lines[which];
          const q = (sec % 1.8) / 1.4;
          if (q <= 1) {
            const p = { x: l[0].x + (l[1].x - l[0].x) * q, y: l[0].y + (l[1].y - l[0].y) * q };
            const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26);
            grad.addColorStop(0, "rgba(255,255,255,0.95)");
            grad.addColorStop(0.35, "rgba(255,209,232,0.6)");
            grad.addColorStop(1, "rgba(250,81,162,0)");
            g.fillStyle = grad;
            g.beginPath();
            g.arc(p.x, p.y, 26, 0, Math.PI * 2);
            g.fill();
          }
          // Where to start: a ring at the line's beginning.
          g.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(sec * 4)})`;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(l[0].x, l[0].y, geo.width * 0.62, 0, Math.PI * 2);
          g.stroke();
        }
      }
      g.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, done, touched, progress, reduce]);

  function mark(p: Pt) {
    const r = Math.max(geo.width * 0.85, 26);
    let changed = false;
    geo.lines.forEach((l, li) => {
      for (let i = 0; i < SAMPLES; i++) {
        if (covered.current[li][i]) continue;
        const q = sample(l, i);
        if (Math.hypot(q.x - p.x, q.y - p.y) <= r) {
          covered.current[li][i] = true;
          changed = true;
        }
      }
    });
    if (!changed) return;
    const next = covered.current.map((c) => c.filter(Boolean).length / SAMPLES) as [number, number];
    next.forEach((v, li) => {
      if (v >= ENOUGH && !finished.current[li]) {
        finished.current[li] = true;
        covered.current[li].fill(true);
        tapLight();
      }
    });
    setProgress(covered.current.map((c) => c.filter(Boolean).length / SAMPLES) as [number, number]);
    if (finished.current[0] && finished.current[1] && !done) {
      tapSuccess();
      setTimeout(() => setDone(true), 450);
    }
  }

  const at = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function down(e: React.PointerEvent) {
    if (done) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setTouched(true);
    last.current = at(e);
    mark(last.current);
  }
  function move(e: React.PointerEvent) {
    if (!last.current || done) return;
    const p = at(e);
    // A quick swipe: every few pixels between the two points counts.
    const steps = Math.ceil(Math.hypot(p.x - last.current.x, p.y - last.current.y) / 6);
    for (let i = 1; i <= steps; i++) mark({ x: last.current.x + ((p.x - last.current.x) * i) / steps, y: last.current.y + ((p.y - last.current.y) * i) / steps });
    last.current = p;
  }
  function up() {
    last.current = null;
  }
  function skip() {
    covered.current.forEach((c) => c.fill(true));
    finished.current = [true, true];
    setProgress([1, 1]);
    setTouched(true);
    setDone(true);
  }
  function again() {
    covered.current = [Array(SAMPLES).fill(false), Array(SAMPLES).fill(false)];
    finished.current = [false, false];
    lift.current = 0;
    setProgress([0, 0]);
    setTouched(false);
    setDone(false);
  }

  const lineDone = progress.map((p) => p >= ENOUGH);

  return (
    <div className="relative flex h-full min-h-[100dvh] w-full flex-col overflow-hidden bg-[radial-gradient(120%_70%_at_50%_45%,#4a1450_0%,#2b0b2e_45%,#14051a_100%)] text-white">
      <div ref={box} className="absolute inset-0 touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Trace the X with your finger" role="img">
        <canvas ref={canvas} className="absolute inset-0" style={{ width: size.w, height: size.h }} />
      </div>

      {/* Before: what to do, and why. */}
      <AnimatePresence>
        {!done && (
          <motion.div className="pointer-events-none relative z-10 px-6 pt-[calc(env(safe-area-inset-top)+3.5rem)] text-center" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }}>
            <p className="font-serif text-[2.1rem] leading-[1.08]">
              Trace the X
              <br />
              <span className="italic text-[#FA51A2]">to open your world.</span>
            </p>
            <p className="mx-auto mt-3 max-w-[18rem] text-sm leading-relaxed text-white/65">Follow the dotted lines with your finger. Your trips, concerts and matches are waiting behind them.</p>
            <div className="mt-4 flex items-center justify-center gap-2" aria-hidden>
              {lineDone.map((d, i) => (
                <motion.span key={i} animate={{ scale: d ? [1, 1.4, 1] : 1 }} transition={{ duration: 0.35 }} className={`h-2 w-8 rounded-full ${d ? "bg-gradient-to-r from-[#FA51A2] to-[#FB7822]" : "bg-white/20"}`} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* After: the welcome. */}
      <AnimatePresence>
        {done && (
          <motion.div className="relative z-10 mt-auto flex flex-col items-center px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] text-center" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}>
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
              <RotateCcw size={12} aria-hidden /> Trace again
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!done && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-sm">
          <Link href={signInHref} className="text-white/55 hover:text-white">
            I have an account
          </Link>
          <button type="button" onClick={skip} className="text-white/55 hover:text-white">
            Skip
          </button>
        </div>
      )}
    </div>
  );
}
