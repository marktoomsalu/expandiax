"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { MeshPhongMaterial, Color } from "three";
import { geoCentroid } from "d3-geo";
import { loadLand, SAMPLE_CODES, SAMPLE_HOME, type Land } from "./world";

const PINK = "#FA51A2";
const ORANGE = "#FB7822";

type Arc = { startLat: number; startLng: number; endLat: number; endLng: number; delay: number };

/**
 * The hero's globe: dotted land, the sample traveller's countries lit pink to
 * orange, and their trips flying out from home. Turns by itself; on a computer
 * you can spin it, on a phone it never gets in the way of scrolling.
 */
export default function GlobeScene({ size }: { size: number }) {
  const ref = useRef<GlobeMethods | undefined>(undefined);
  const [land, setLand] = useState<Land[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadLand().then(setLand).catch(() => {});
  }, []);

  const visited = useMemo(() => new Set(SAMPLE_CODES), []);
  const centres = useMemo(() => {
    const m = new Map<string, [number, number]>();
    for (const f of land) if (f.code) m.set(f.code, geoCentroid(f) as [number, number]);
    return m;
  }, [land]);

  const arcs = useMemo<Arc[]>(() => {
    const home = centres.get(SAMPLE_HOME);
    if (!home) return [];
    return SAMPLE_CODES.filter((c) => c !== SAMPLE_HOME)
      .map((c, i) => {
        const to = centres.get(c);
        return to ? { startLng: home[0], startLat: home[1], endLng: to[0], endLat: to[1], delay: i } : null;
      })
      .filter((a): a is Arc => !!a);
  }, [centres]);

  const material = useMemo(
    () => new MeshPhongMaterial({ color: new Color("#1c0722"), emissive: new Color("#12031a"), shininess: 8, transparent: true, opacity: 0.96 }),
    []
  );

  // Start over the Atlantic, so home (Canada) and Europe are both in view.
  useEffect(() => {
    const g = ref.current;
    if (!g || !ready) return;
    g.pointOfView({ lat: 28, lng: -30, altitude: 2.15 }, 0);
    const c = g.controls() as unknown as { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean; enablePan: boolean };
    c.autoRotate = true;
    c.autoRotateSpeed = 0.45;
    c.enableZoom = false;
    c.enablePan = false;
  }, [ready]);

  const home = centres.get(SAMPLE_HOME);

  return (
    <Globe
      ref={ref}
      width={size}
      height={size}
      backgroundColor="rgba(0,0,0,0)"
      globeMaterial={material}
      showAtmosphere
      atmosphereColor={PINK}
      atmosphereAltitude={0.22}
      onGlobeReady={() => setReady(true)}
      hexPolygonsData={land}
      hexPolygonResolution={3}
      hexPolygonMargin={0.42}
      hexPolygonUseDots
      hexPolygonAltitude={(d) => (visited.has((d as Land).code ?? "") ? 0.012 : 0.004)}
      hexPolygonColor={(d) => {
        const code = (d as Land).code ?? "";
        if (!visited.has(code)) return "rgba(255, 209, 232, 0.32)";
        return SAMPLE_CODES.indexOf(code) % 2 ? ORANGE : PINK;
      }}
      arcsData={arcs}
      arcColor={() => [PINK, ORANGE]}
      arcAltitudeAutoScale={0.42}
      arcStroke={0.55}
      arcDashLength={0.45}
      arcDashGap={1.6}
      arcDashInitialGap={(d) => (d as Arc).delay * 0.35}
      arcDashAnimateTime={3800}
      ringsData={home ? [{ lat: home[1], lng: home[0] }] : []}
      ringColor={() => (t: number) => `rgba(250, 81, 162, ${1 - t})`}
      ringMaxRadius={5}
      ringPropagationSpeed={2.2}
      ringRepeatPeriod={1400}
    />
  );
}
