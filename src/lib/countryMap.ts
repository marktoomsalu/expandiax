import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoContains, geoPath, type GeoProjection } from "d3-geo";
import type { MultiPolygon, Polygon } from "geojson";

// The country map (in the app, and as a Story picture): one country's outline
// with its neighbours faint around it, your places on it, and the line of your
// journey through them in the order you first went. Drawn the same way in
// both, so what you share is what you see.

export type CountryShapes = { code: string; shape: Polygon | MultiPolygon; neighbours: (Polygon | MultiPolygon)[] };

export type MapPlace = {
  name: string;
  lat: number;
  lng: number;
  /** Your own photo from there (a cover), if any. */
  photo?: string | null;
  trips: number;
  /** First time there (YYYY-MM-DD), for the order of the line. */
  from?: string | null;
  lived?: boolean;
};

type Pt = [number, number];

/** The parts worth framing: every part with a place, the mainland, and islands of any size (Sicily, Sardinia). */
function focus(shape: Polygon | MultiPolygon, places: MapPlace[]): MultiPolygon {
  if (shape.type === "Polygon") return { type: "MultiPolygon", coordinates: [shape.coordinates] };
  const polys = shape.coordinates;
  const areas = polys.map((c) => geoArea({ type: "Polygon", coordinates: c }));
  const biggest = areas.indexOf(Math.max(...areas));
  const keep = polys.filter(
    (c, i) =>
      i === biggest ||
      areas[i] > areas[biggest] * 0.05 ||
      places.some((p) => geoContains({ type: "Polygon", coordinates: c }, [p.lng, p.lat]))
  );
  return { type: "MultiPolygon", coordinates: keep };
}

/** A projection that suits any country (equal-area, centred on it), fitted to a box. */
export function fitCountry(shapes: CountryShapes, places: MapPlace[], width: number, height: number, pad: number): GeoProjection {
  const frame = focus(shapes.shape, places);
  const [lng, lat] = geoCentroid(frame);
  const extent: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: {}, geometry: frame },
      ...(places.length ? [{ type: "Feature" as const, properties: {}, geometry: { type: "MultiPoint" as const, coordinates: places.map((p) => [p.lng, p.lat]) } }] : []),
    ],
  };
  return geoAzimuthalEqualArea()
    .rotate([-lng, -lat])
    .clipAngle(90)
    .fitExtent(
      [
        [pad, pad],
        [width - pad, height - pad],
      ],
      extent
    );
}

/** Your places in the order you first went (undated last), for the journey line. */
export function inOrder(places: MapPlace[]): MapPlace[] {
  return [...places].sort((a, b) => (a.from ?? "9999").localeCompare(b.from ?? "9999"));
}

/** SVG path data for the outline and the neighbours. */
export function shapePaths(shapes: CountryShapes, proj: GeoProjection) {
  const path = geoPath(proj);
  return {
    country: path(shapes.shape) ?? "",
    neighbours: shapes.neighbours.map((n) => path(n) ?? "").filter(Boolean),
  };
}

const DAY = 86_400_000;

/**
 * Your trips, as routes: places in the order you first went, split wherever
 * more than three weeks pass between them (a new trip), so each trip is its
 * own line and separate trips aren't joined across the country.
 */
export function tripRoutes<T extends { from?: string | null }>(ordered: T[]): T[][] {
  const routes: T[][] = [];
  let cur: T[] = [];
  for (const p of ordered) {
    const prev = cur[cur.length - 1];
    const gap = prev?.from && p.from ? Math.abs(Date.parse(p.from) - Date.parse(prev.from)) / DAY : Infinity;
    if (prev && gap <= 21) cur.push(p);
    else {
      if (cur.length) routes.push(cur);
      cur = [p];
    }
  }
  if (cur.length) routes.push(cur);
  return routes.filter((r) => r.length > 1);
}

/** Several routes, each as gentle arcs (see journeyPath), as one SVG path. */
export function routesPath(routes: Pt[][]): string {
  return routes.map(journeyPath).filter(Boolean).join(" ");
}

/**
 * Which places show their photo: busiest first (lived-in counts extra), and
 * never two photos on top of each other; the others stay dots.
 */
export function photoPins<T extends { x: number; y: number; photo?: string | null; trips: number; lived?: boolean; name: string }>(pts: T[], size: number, max = 10): Set<string> {
  const chosen: T[] = [];
  for (const p of [...pts].filter((q) => q.photo).sort((a, b) => b.trips + (b.lived ? 2 : 0) - (a.trips + (a.lived ? 2 : 0)))) {
    if (chosen.length >= max) break;
    if (chosen.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < size * 0.95)) continue;
    chosen.push(p);
  }
  return new Set(chosen.map((c) => c.name));
}

/** A journey: gentle arcs from place to place, as an SVG path. */
export function journeyPath(points: Pt[]): string {
  if (points.length < 2) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    // Bend a little to one side, so the line reads as a journey, not a chart.
    const k = 0.18;
    d += ` Q${(mx - dy * k).toFixed(1)},${(my + dx * k).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

/**
 * Which places get a name next to them: busiest first, skipping any whose
 * label would sit on one already placed. Labels go right of the dot, or left
 * near the right edge.
 */
export function labelled(points: { x: number; y: number; name: string; weight: number }[], width: number, charW: number, lineH: number, gap: number, max = 8) {
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const out: { name: string; x: number; y: number; anchor: "start" | "end" }[] = [];
  for (const p of [...points].sort((a, b) => b.weight - a.weight)) {
    if (out.length >= max) break;
    const w = p.name.length * charW;
    const right = p.x + gap + w < width - 8;
    const x0 = right ? p.x + gap : p.x - gap - w;
    const box = { x0: x0 - 4, y0: p.y - lineH / 2 - 2, x1: x0 + w + 4, y1: p.y + lineH / 2 + 2 };
    if (boxes.some((b) => !(box.x1 < b.x0 || b.x1 < box.x0 || box.y1 < b.y0 || b.y1 < box.y0))) continue;
    boxes.push(box);
    out.push({ name: p.name, x: right ? p.x + gap : p.x - gap, y: p.y, anchor: right ? "start" : "end" });
  }
  return out;
}
