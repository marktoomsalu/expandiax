"use client";

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { cn } from "@/lib/utils";

export type PlanMapPoint = { id: string; name: string; lat: number; lng: number; stop?: boolean; note?: string };

// OpenFreeMap: free map tiles, no key; its styles carry the credit its licence asks for.
const STYLE = { light: "https://tiles.openfreemap.org/styles/positron", dark: "https://tiles.openfreemap.org/styles/dark" };
const PINK = "#FA51A2";

/**
 * The plan on a real map: its stops numbered, with the route between them
 * drawing itself in, and the list's places as small pins. Pins drop in one
 * after another. The map library loads only once it's on screen.
 */
export function PlanMap({ points, className }: { points: PlanMapPoint[]; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const key = points.map((p) => `${p.id}:${p.lat},${p.lng}`).join("|");
  useEffect(() => {
    if (!visible || !box.current || points.length === 0) return;
    let map: import("maplibre-gl").Map | null = null;
    let cancelled = false;
    let frame = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !box.current) return;
      maplibre.setWorkerUrl(`/maplibre/${maplibre.getVersion()}/maplibre-gl-worker.mjs`);
      const dark = document.documentElement.classList.contains("dark");
      const m = new maplibre.Map({ container: box.current, style: dark ? STYLE.dark : STYLE.light, center: [points[0].lng, points[0].lat], zoom: 9, attributionControl: false, cooperativeGestures: true });
      map = m;
      m.addControl(new maplibre.AttributionControl({ compact: true }));
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

      const stops = points.filter((p) => p.stop);
      let n = 0;
      points.forEach((p, i) => {
        const pin = document.createElement("div");
        const inner = document.createElement("div");
        if (p.stop) {
          n += 1;
          inner.className = "flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-lg";
          inner.style.background = PINK;
          inner.textContent = String(n);
        } else {
          inner.className = "h-4 w-4 rounded-full border-[3px] border-white shadow-md";
          inner.style.background = "#7c5cff";
        }
        // Drop in, one after another.
        if (!reduce) {
          inner.style.transition = "transform 420ms cubic-bezier(.34,1.56,.64,1), opacity 300ms";
          inner.style.transform = "translateY(-18px) scale(.6)";
          inner.style.opacity = "0";
          setTimeout(() => {
            inner.style.transform = "translateY(0) scale(1)";
            inner.style.opacity = "1";
          }, 250 + i * 90);
        }
        pin.appendChild(inner);
        pin.title = p.name;
        new maplibre.Marker({ element: pin })
          .setLngLat([p.lng, p.lat])
          .setPopup(new maplibre.Popup({ offset: 16, closeButton: false }).setText(p.note ? `${p.name} · ${p.note}` : p.name))
          .addTo(m);
      });

      if (points.length > 1) {
        const bounds = new maplibre.LngLatBounds();
        points.forEach((p) => bounds.extend([p.lng, p.lat]));
        m.fitBounds(bounds, { padding: 56, maxZoom: 12, duration: 0 });
      } else m.setZoom(12);

      if (stops.length > 1) {
        m.on("load", () => {
          const full = stops.map((p) => [p.lng, p.lat] as [number, number]);
          const line = (coords: [number, number][]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: coords } });
          m.addSource("route", { type: "geojson", data: line(reduce ? full : full.slice(0, 1)) });
          m.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": PINK, "line-width": 3, "line-dasharray": [1.5, 1.5] } }, undefined);
          if (reduce) return;
          // Draw the route in: walk along it, a little more each frame.
          const steps = 60;
          const segs = full.length - 1;
          let t = 0;
          const tick = () => {
            t += 1;
            const pos = (t / steps) * segs;
            const i = Math.min(segs - 1, Math.floor(pos));
            const f = Math.min(1, pos - i);
            const a = full[i];
            const b = full[i + 1];
            const head: [number, number] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
            (m.getSource("route") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(line([...full.slice(0, i + 1), head]));
            if (t < steps) frame = requestAnimationFrame(tick);
          };
          frame = requestAnimationFrame(tick);
        });
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, key]);

  return <div ref={box} className={cn("h-80 w-full overflow-hidden rounded-3xl border border-line bg-raised", className)} aria-label="Map of the plan" role="region" />;
}
