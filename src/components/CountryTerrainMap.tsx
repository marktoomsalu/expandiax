"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { geoBounds } from "d3-geo";
import { Share } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";
import { cn } from "@/lib/utils";
import type { CountryShapes } from "@/lib/countryMap";
import { PAPER, terrainStyle } from "@/lib/terrainStyle";

export type TerrainPlace = {
  name: string;
  lat: number;
  lng: number;
  href?: string;
};

const PLUM = "#2b0b2e";

/**
 * A country as a quiet real map: its land and mountains in paper tones, the
 * neighbours veiled, and your places as small pink marks with their names.
 * Tap a mark to open that place. Share turns what's on screen into a Story
 * picture: the map, the country's name, and ExpandiaX only as a small mark.
 */
export function CountryTerrainMap({
  code,
  name,
  places,
  onStory,
  shareable = true,
  fallback,
  className,
  mapClassName = "aspect-[4/5]",
}: {
  code: string;
  name: string;
  places: TerrainPlace[];
  /** Design preview: see the Story picture as it's made. */
  onStory?: (url: string) => void;
  /** Share only on your own pages (not someone else's "where I've been"). */
  shareable?: boolean;
  /** Shown instead when there's no outline for this place (territories): the plain map. */
  fallback?: React.ReactNode;
  className?: string;
  /** The map's size (height or aspect). */
  mapClassName?: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const story = useRef<File | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setVisible(true),
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const key = `${code}|${places
    .map((p) => `${p.name}:${p.lat},${p.lng}`)
    .join("|")}`;
  useEffect(() => {
    if (!visible || !box.current) return;
    let map: import("maplibre-gl").Map | null = null;
    let cancelled = false;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const [maplibre, shapes] = await Promise.all([
        import("maplibre-gl"),
        fetch(`/data/shapes/${code.toUpperCase()}.json`).then((r) =>
          r.ok ? (r.json() as Promise<CountryShapes>) : null
        ),
      ]);
      if (cancelled || !box.current) return;
      if (!shapes) {
        setMissing(true);
        return;
      }
      maplibre.setWorkerUrl(
        `/maplibre/${maplibre.getVersion()}/maplibre-gl-worker.mjs`
      );
      const fc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: places.map((p, i) => ({
          type: "Feature",
          id: i,
          properties: { name: p.name, href: p.href ?? "" },
          geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        })),
      };
      // Frame the country (and any place outside it), with room around the edges.
      const [[w, s], [e, n]] = geoBounds({
        type: "FeatureCollection",
        features: [
          { type: "Feature", properties: {}, geometry: shapes.shape },
          ...fc.features,
        ],
      } as GeoJSON.FeatureCollection);
      const m = new maplibre.Map({
        container: box.current,
        style: terrainStyle(shapes.shape, fc),
        bounds: [
          [w, s],
          [e, n],
        ],
        fitBoundsOptions: { padding: 22 },
        attributionControl: false,
        // One finger scrolls the page; two fingers (or ctrl + scroll) move the map.
        cooperativeGestures: true,
        // So what's on screen can become the Story picture.
        canvasContextAttributes: { preserveDrawingBuffer: true },
        dragRotate: false,
        pitchWithRotate: false,
        // At least iPhone sharpness, so the shared picture is crisp from any screen.
        pixelRatio: Math.max(window.devicePixelRatio || 1, 3),
      });
      map = m;
      m.addControl(
        new maplibre.AttributionControl({ compact: true }),
        "bottom-left"
      );
      // The credits start folded into the small (i).
      m.once("load", () =>
        box.current
          ?.querySelector(".maplibregl-ctrl-attrib")
          ?.classList.remove("maplibregl-compact-show")
      );
      // The mark for a place, drawn once: a soft pink halo, a pink dot ringed in white (at 2×).
      m.setMissingStyleImageResolver((id) => {
        if (id !== "visit-dot" || m.hasImage("visit-dot")) return;
        const size = 48;
        const c = document.createElement("canvas");
        c.width = c.height = size;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "rgba(250,81,162,0.17)";
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FA51A2";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        m.addImage("visit-dot", ctx.getImageData(0, 0, size, size), {
          pixelRatio: 1,
        });
      });

      // Tap a place: open it.
      for (const layer of ["visit"]) {
        m.on("click", layer, (ev) => {
          const href = ev.features?.[0]?.properties?.href as string | undefined;
          if (href) router.push(href);
        });
        m.on(
          "mouseenter",
          layer,
          () => (m.getCanvas().style.cursor = "pointer")
        );
        m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
      }

      // Each time the map settles, make the Story picture, so Share opens at once
      // (iPhone only lets a page share straight from a tap).
      if (shareable || onStory)
        m.on("idle", () => {
          clearTimeout(idleTimer);
          idleTimer = setTimeout(async () => {
            const file = await makeStory(m.getCanvas(), name);
            if (!file || cancelled) return;
            story.current = file;
            setReady(true);
            onStory?.(URL.createObjectURL(file));
          }, 350);
        });
    })();
    return () => {
      cancelled = true;
      clearTimeout(idleTimer);
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, key]);

  async function share() {
    const file = story.current;
    if (!file) return;
    setBusy(true);
    try {
      const nav = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
      };
      if (nav.canShare?.({ files: [file] }))
        await nav.share({ files: [file] }).catch(() => {});
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
      }
    } finally {
      setBusy(false);
    }
  }

  if (missing && fallback) return <>{fallback}</>;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl ring-1 ring-black/5",
        className
      )}
      style={{ background: PAPER }}
    >
      <div
        ref={box}
        className={cn("w-full", mapClassName)}
        role="region"
        aria-label={`Map of ${name} with the places you've been`}
      />
      {shareable && (
        <button
          onClick={share}
          disabled={!ready || busy}
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-2 text-sm font-semibold shadow-sm backdrop-blur transition active:scale-95 disabled:opacity-40"
          style={{ color: PLUM }}
        >
          <Share size={15} aria-hidden /> Share
        </button>
      )}
    </div>
  );
}

/**
 * The Story picture (1080 × 1920): paper, the country's name, the map as it
 * is on screen, and ExpandiaX only as a small mark at the bottom.
 */
async function makeStory(
  mapCanvas: HTMLCanvasElement,
  name: string
): Promise<File | null> {
  try {
    await Promise.all([
      document.fonts.load("400 120px Fraunces"),
      document.fonts.load("italic 400 40px Fraunces"),
    ]);
    const W = 1080;
    const H = 1920;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);

    // The map, full width, its top and bottom melting into the paper.
    const mh = Math.round((mapCanvas.height / mapCanvas.width) * W);
    // Title and map as one block, centred on the picture.
    const block = 250 + mh;
    const top = Math.max(120, Math.round((H - block) / 2) - 20);
    const my = top + 250;
    ctx.drawImage(mapCanvas, 0, my, W, mh);
    for (const [y0, y1] of [
      [my, my + 140],
      [my + mh, my + mh - 140],
    ]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, PAPER);
      g.addColorStop(1, "rgba(244,239,232,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, Math.min(y0, y1), W, 140);
    }

    // The name, like the title of a print, just above the map.
    const titleY = top + 180;
    ctx.textAlign = "center";
    ctx.fillStyle = PLUM;
    ctx.font = `400 ${name.length > 12 ? 100 : 124}px Fraunces, Georgia, serif`;
    ctx.fillText(name, W / 2, titleY - 70);
    ctx.fillStyle = "#8f7682";
    ctx.font = "italic 400 40px Fraunces, Georgia, serif";
    ctx.fillText("where I’ve been", W / 2, titleY);

    // ExpandiaX, quietly.
    const mark = new Image();
    mark.src = "/wordmark.svg";
    await mark.decode().catch(() => null);
    if (mark.complete && mark.naturalWidth) {
      const h = 30;
      const w = (mark.naturalWidth / mark.naturalHeight) * h;
      ctx.globalAlpha = 0.55;
      ctx.drawImage(mark, (W - w) / 2, H - 120, w, h);
      ctx.globalAlpha = 1;
    }

    const blob = await new Promise<Blob | null>((r) =>
      c.toBlob(r, "image/png")
    );
    return blob
      ? new File(
          [blob],
          `${name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")}-where-ive-been.png`,
          { type: "image/png" }
        )
      : null;
  } catch {
    return null;
  }
}
