import { unstable_cache } from "next/cache";
import { categoryFromOsm, categoryFromText, type PlaceCategory } from "./core";

// Finding places for a trip's list, and finding where a place saved in
// Google Maps is (when Google's export only has its name): OpenStreetMap
// through Photon (komoot), free and with no key. Only the typed text and
// the country go to it, never who's asking. Answers are cached for a week.

export type PlaceHit = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  countryCode: string | null;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    osm_key?: string;
    osm_value?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
};

type Box = [number, number, number, number]; // minLng, minLat, maxLng, maxLat

/** A country's box, from its outline (public/data/shapes). Null for one that wraps the date line. */
export const countryBox = unstable_cache(
  async (code: string): Promise<Box | null> => {
    try {
      const r = await fetch(`https://expandiax.com/data/shapes/${code.toUpperCase()}.json`);
      if (!r.ok) return null;
      const d = (await r.json()) as { shape?: { coordinates?: unknown } };
      let box: Box = [180, 90, -180, -90];
      const walk = (c: unknown) => {
        if (Array.isArray(c) && typeof c[0] === "number" && typeof c[1] === "number") {
          box = [Math.min(box[0], c[0]), Math.min(box[1], c[1]), Math.max(box[2], c[0]), Math.max(box[3], c[1])];
        } else if (Array.isArray(c)) c.forEach(walk);
      };
      walk(d.shape?.coordinates);
      return box[0] < box[2] && box[2] - box[0] < 180 ? box : null;
    } catch {
      return null;
    }
  },
  ["country-box"],
  { revalidate: 60 * 60 * 24 * 30 }
);

function hitOf(f: PhotonFeature): PlaceHit | null {
  const p = f.properties ?? {};
  const c = f.geometry?.coordinates;
  if (!p.name || !c) return null;
  const street = [p.street, p.housenumber].filter(Boolean).join(" ");
  const address = [street, p.city ?? p.district ?? p.county, p.state, p.country].filter(Boolean).join(", ");
  const fromOsm = categoryFromOsm(p.osm_key, p.osm_value);
  return {
    name: p.name,
    address,
    lat: c[1],
    lng: c[0],
    category: fromOsm === "place" ? categoryFromText(p.name) : fromOsm,
    countryCode: p.countrycode ? p.countrycode.toUpperCase() : null,
  };
}

const photon = (q: string, code: string, limit: number) =>
  unstable_cache(
    async (): Promise<PlaceHit[]> => {
      const box = await countryBox(code);
      const qs = new URLSearchParams({ q, limit: String(Math.min(limit * 3, 30)), lang: "en" });
      if (box) qs.set("bbox", box.join(","));
      const r = await fetch(`https://photon.komoot.io/api/?${qs}`, { headers: { "User-Agent": "ExpandiaX/1.0 (https://expandiax.com)" } });
      if (!r.ok) throw new Error(`photon_${r.status}`);
      const d = (await r.json()) as { features?: PhotonFeature[] };
      // Towns and regions aren't places to go to on a list.
      const AREAS = ["city", "town", "village", "state", "country", "county", "district", "locality"];
      return (d.features ?? [])
        .filter((f) => !AREAS.includes((f.properties?.type ?? "").toLowerCase()))
        .map(hitOf)
        .filter((h): h is PlaceHit => !!h && h.countryCode === code.toUpperCase())
        .slice(0, limit);
    },
    ["photon", code.toUpperCase(), q.toLowerCase(), String(limit)],
    { revalidate: 60 * 60 * 24 * 7 }
  )();

/** Places in a country matching what's typed: cafés, sights, beaches… */
export async function searchPlacesIn(q: string, countryCode: string, limit = 8): Promise<PlaceHit[]> {
  const text = q.trim().slice(0, 120);
  if (text.length < 2 || !/^[A-Z]{2}$/i.test(countryCode)) return [];
  return photon(text, countryCode, limit).catch(() => []);
}

/** Where a saved place is, from its name, if it's in this country (null: not there). Throws if the search itself failed. */
export async function locateIn(name: string, countryCode: string): Promise<PlaceHit | null> {
  const text = name.trim().slice(0, 120);
  if (text.length < 2) return null;
  const hits = await photon(text, countryCode, 1);
  return hits[0] ?? null;
}

/** Anywhere in the world, towns and countries included: a trip's stops when Google isn't set up. */
export async function searchAnywhere(q: string, limit = 6): Promise<(PlaceHit & { scale: "country" | "area" | "place"; kind: string })[]> {
  const text = q.trim().slice(0, 120);
  if (text.length < 2) return [];
  return unstable_cache(
    async () => {
      const r = await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: text, limit: String(limit), lang: "en" })}`, { headers: { "User-Agent": "ExpandiaX/1.0 (https://expandiax.com)" } });
      if (!r.ok) return [];
      const d = (await r.json()) as { features?: PhotonFeature[] };
      return (d.features ?? []).flatMap((f) => {
        const h = hitOf(f);
        if (!h) return [];
        const type = (f.properties?.type ?? "").toLowerCase();
        const scale = type === "country" ? ("country" as const) : ["city", "town", "village", "state", "county", "district", "locality"].includes(type) ? ("area" as const) : ("place" as const);
        const kind = scale === "country" ? "Country" : type === "state" || type === "county" ? "Region" : scale === "area" ? "Town" : "Place";
        return [{ ...h, scale, kind }];
      });
    },
    ["photon-any", text.toLowerCase(), String(limit)],
    { revalidate: 60 * 60 * 24 * 7 }
  )().catch(() => []);
}
