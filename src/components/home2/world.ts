import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import { countryByNumeric } from "@/lib/countries";

export type Land = Feature<Geometry, { name: string }> & {
  id: string;
  code?: string;
};

// A few shapes carry empty slivers (North Korea has one: four copies of a
// single point), which the globe's dot grid can't handle. Drop them.
function solid(g: Geometry): Geometry {
  if (g.type !== "MultiPolygon") return g;
  const real = (ring: number[][]) =>
    new Set(ring.map((p) => p.join())).size >= 3;
  return { ...g, coordinates: g.coordinates.filter((poly) => real(poly[0])) };
}

// At this resolution France's shape includes French Guiana. Give it its own
// (untappable) shape, so tapping France doesn't light up South America.
function splitGuiana(f: Land): Land[] {
  if (String(f.id) !== "250" || f.geometry.type !== "MultiPolygon") return [f];
  const parts = f.geometry.coordinates;
  const away = parts.filter((p) => p[0][0][0] < -40);
  if (!away.length) return [f];
  return [
    {
      ...f,
      geometry: {
        type: "MultiPolygon",
        coordinates: parts.filter((p) => p[0][0][0] >= -40),
      },
    },
    {
      ...f,
      id: "254",
      properties: { name: "French Guiana" },
      geometry: { type: "MultiPolygon", coordinates: away },
    },
  ];
}

let cache: Promise<Land[]> | null = null;

/** The world's countries (110m), fetched once and shared by the globe and the tap map. */
export function loadLand(): Promise<Land[]> {
  if (!cache) {
    cache = fetch("/data/world-110m.json")
      .then((r) => r.json())
      .then((topo: Topology) => {
        const fc = feature(
          topo,
          topo.objects.countries as GeometryCollection<{ name: string }>
        );
        return (fc.features as Land[])
          .filter((f) => f.properties.name !== "Antarctica")
          .flatMap(splitGuiana)
          .map((f) => ({
            ...f,
            geometry: solid(f.geometry),
            id: String(f.id),
            code: countryByNumeric(String(f.id))?.code,
          }));
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

// Maya's world: the example traveller the homepage shows (Canada is home).
export const SAMPLE_CODES = [
  "CA",
  "US",
  "MX",
  "PE",
  "CL",
  "AR",
  "IS",
  "PT",
  "ES",
  "FR",
  "IT",
  "GR",
  "MA",
  "NA",
  "ZA",
  "TZ",
  "JO",
  "IN",
  "TH",
  "VN",
  "KR",
  "JP",
  "NZ",
];
export const SAMPLE_HOME = "CA";
