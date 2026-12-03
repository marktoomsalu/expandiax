// Google Maps places, from Google's own export format (a Takeout archive
// or the Data Portability API's, which is the same): each saved list is a
// CSV ("Saved/Want to go.csv": Title, Note, URL, …) and Starred places a
// GeoJSON file with coordinates and the country. Pure, so it's tested.

export type SavedPlace = {
  list: string;
  name: string;
  address: string;
  note: string;
  url: string | null;
  lat: number | null;
  lng: number | null;
  countryCode: string | null;
};

const MAX_PLACES = 5000;

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

/** Coordinates written into a Google Maps link (…/@37.1,25.4,17z, !3d37.1!4d25.4, ?q=37.1,25.4). */
export function coordsFromUrl(url: string): { lat: number; lng: number } | null {
  const patterns = [/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, /[?&](?:q|query|ll|center|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) return { lat, lng };
    }
  }
  return null;
}

/** The place's name in a Google Maps link (…/maps/place/Caf%C3%A9+Sperl/…), if it has one. */
export function nameFromUrl(url: string): string | null {
  const m = url.match(/\/maps\/place\/([^/@?]+)/);
  if (!m) return null;
  try {
    const name = decodeURIComponent(m[1].replace(/\+/g, " ")).trim();
    return name && !/^-?\d+(\.\d+)?,\s*-?\d+/.test(name) ? name : null;
  } catch {
    return null;
  }
}

/** A list's name from its file ("Takeout/Saved/Want to go.csv" → "Want to go"). */
export function listNameOf(path: string): string {
  const file = path.split("/").pop() ?? path;
  return file.replace(/\.(csv|json|geojson)$/i, "").trim() || "Saved";
}

/** One saved list (a CSV). Rows without a title or a link are skipped. */
/** A Google Maps link (a place, a search, a share link), not some other saved page. */
export function isMapsUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === "maps.app.goo.gl" || host === "maps.google.com" || /(^|\.)google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps")) return true;
    return host === "goo.gl" && u.pathname.startsWith("/maps");
  } catch {
    return false;
  }
}

export function placesFromCsv(text: string, list: string): SavedPlace[] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iTitle = col("title", "name");
  const iUrl = col("url", "google maps url");
  const iNote = col("note", "notes");
  const iComment = col("comment", "comments");
  if (iTitle < 0 && iUrl < 0) return [];
  const out: SavedPlace[] = [];
  for (const r of rows.slice(1)) {
    const url = iUrl >= 0 ? r[iUrl]?.trim() || null : null;
    // Only places: Saved also holds web links and images, which we leave out.
    if (url && !isMapsUrl(url)) continue;
    const name = (iTitle >= 0 ? r[iTitle]?.trim() : "") || (url ? nameFromUrl(url) : null);
    if (!name) continue;
    const at = url ? coordsFromUrl(url) : null;
    const note = [iNote >= 0 ? r[iNote] : "", iComment >= 0 ? r[iComment] : ""].map((s) => (s ?? "").trim()).filter(Boolean).join(" · ");
    out.push({ list, name: name.slice(0, 300), address: "", note: note.slice(0, 500), url: url && /^https:\/\//.test(url) ? url.slice(0, 1000) : null, lat: at?.lat ?? null, lng: at?.lng ?? null, countryCode: null });
  }
  return out;
}

type Feature = {
  geometry?: { type?: string; coordinates?: unknown[] } | null;
  properties?: Record<string, unknown> | null;
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** Starred places (GeoJSON), in both the current and the older Takeout shape. */
export function placesFromGeoJson(text: string, list = "Starred places"): SavedPlace[] {
  let doc: { features?: Feature[] };
  try {
    doc = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return [];
  }
  if (!Array.isArray(doc?.features)) return [];
  const out: SavedPlace[] = [];
  for (const f of doc.features) {
    const pr = f.properties ?? {};
    const loc = (pr.location ?? pr.Location ?? {}) as Record<string, unknown>;
    const geo = (loc["Geo Coordinates"] ?? {}) as Record<string, unknown>;
    const url = str(pr.google_maps_url) || str(pr["Google Maps URL"]) || null;
    const name = str(loc.name) || str(loc["Business Name"]) || str(pr.Title) || str(pr.name) || (url ? nameFromUrl(url) ?? "" : "") || str(loc.address) || str(loc.Address);
    if (!name) continue;
    const c = f.geometry?.type === "Point" && Array.isArray(f.geometry.coordinates) ? f.geometry.coordinates : null;
    let lat = num(geo.Latitude) ?? (c ? num(c[1]) : null);
    let lng = num(geo.Longitude) ?? (c ? num(c[0]) : null);
    // Takeout writes [0, 0] when it has no coordinates for a place.
    if (lat === 0 && lng === 0) lat = lng = null;
    if (lat === null && url) {
      const at = coordsFromUrl(url);
      lat = at?.lat ?? null;
      lng = at?.lng ?? null;
    }
    const cc = (str(loc.country_code) || str(loc["Country Code"])).toUpperCase();
    out.push({
      list,
      name: name.slice(0, 300),
      address: (str(loc.address) || str(loc.Address)).slice(0, 300),
      note: str(pr.Comment).slice(0, 500),
      url: url && /^https:\/\//.test(url) ? url.slice(0, 1000) : null,
      lat,
      lng,
      countryCode: /^[A-Z]{2}$/.test(cc) ? cc : null,
    });
  }
  return out;
}

/** Every place in an export's files: CSV lists and GeoJSON starred places; duplicates (same list, name and link) once. */
export function placesFromFiles(files: { name: string; text: string }[]): SavedPlace[] {
  const all: SavedPlace[] = [];
  for (const f of files) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith(".csv")) all.push(...placesFromCsv(f.text, listNameOf(f.name)));
    else if (lower.endsWith(".json") || lower.endsWith(".geojson")) {
      const list = /saved places|starred/i.test(f.name) ? "Starred places" : listNameOf(f.name);
      all.push(...placesFromGeoJson(f.text, list));
    }
  }
  const seen = new Set<string>();
  return all
    .filter((p) => {
      const k = `${p.list}|${p.name.toLowerCase()}|${p.url ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, MAX_PLACES);
}

/** Whether an export's file is one we read (lists and starred places), by its path. */
export const isPlacesFile = (path: string) => /\.(csv|json|geojson)$/i.test(path) && !/(^|\/)(archive_browser|index)\.(html|json)$/i.test(path);
