"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { loadLand, SAMPLE_CODES, SAMPLE_HOME, type Land } from "./world";

/**
 * The app's own globe (same engine, Earth texture, glow and colours as My
 * World), with the sample world lighting up country by country. Loaded only
 * when it's needed, never with the page.
 */
export default function RealGlobe({
  size,
  lit,
}: {
  size: number;
  lit: number;
}) {
  const ref = useRef<GlobeMethods | undefined>(undefined);
  const [land, setLand] = useState<Land[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadLand()
      .then(setLand)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const g = ref.current;
    if (!g || !ready) return;
    g.pointOfView({ lat: 30, lng: -40, altitude: 1.75 }, 0);
    const c = g.controls() as unknown as {
      autoRotate: boolean;
      autoRotateSpeed: number;
      enableZoom: boolean;
      enablePan: boolean;
      enabled: boolean;
    };
    c.autoRotate = true;
    c.autoRotateSpeed = 0.9;
    c.enableZoom = false;
    c.enablePan = false;
    // On a touch screen the page has to keep scrolling, so the globe just turns by itself.
    c.enabled = !window.matchMedia("(pointer: coarse)").matches;
  }, [ready]);

  // Draw only while it's on screen: a 3D globe drawing out of sight still costs every frame.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !ready) return;
    const io = new IntersectionObserver(([e]) => {
      const g = ref.current;
      if (!g) return;
      if (e.isIntersecting) g.resumeAnimation();
      else g.pauseAnimation();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ready]);

  const on = useMemo(() => new Set(SAMPLE_CODES.slice(0, lit)), [lit]);

  return (
    <div ref={box}>
      <Globe
        ref={ref}
        width={size}
        height={size}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl="/site/earth-night.jpg"
        bumpImageUrl="/site/earth-topology.jpg"
        showAtmosphere
        atmosphereColor="#2dd4c5"
        atmosphereAltitude={0.2}
        onGlobeReady={() => setReady(true)}
        polygonsData={land}
        polygonCapColor={(f) => {
          const code = (f as Land).code ?? "";
          if (!on.has(code)) return "rgba(255,255,255,0.06)";
          return code === SAMPLE_HOME
            ? "rgba(250,81,162,0.95)"
            : "rgba(251,120,34,0.9)";
        }}
        polygonSideColor={() => "rgba(20,16,10,0.25)"}
        polygonStrokeColor={() => "rgba(10,8,6,0.55)"}
        polygonAltitude={(f) =>
          on.has((f as Land).code ?? "") ? 0.012 : 0.004
        }
        polygonsTransitionDuration={250}
      />
    </div>
  );
}
