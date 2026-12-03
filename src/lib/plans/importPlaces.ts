import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { geoContains } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { categoryFromText, type PlaceCategory } from "./core";
import { isPlacesFile, placesFromFiles, type SavedPlace } from "./googleSaved";
import { locateIn } from "./placeSearch";
import { unzip } from "./unzip";
import { archiveState, endAccess, openToken, refreshAccess } from "./google";

// Places from Google Maps: saved once per person (google_saved_places),
// then offered to each trip for the places in its country.

const MAX_UPLOAD = 40 * 1024 * 1024;

/** The text files in an upload or archive: a zip's places files, or a single CSV / JSON. */
export function filesOf(name: string, buf: Buffer): { name: string; text: string }[] {
  if (buf.length > MAX_UPLOAD) throw new Error("too_big");
  const isZip = buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50;
  if (isZip) return unzip(buf, isPlacesFile).map((f) => ({ name: f.name, text: f.data.toString("utf8") }));
  if (/\.(csv|json|geojson)$/i.test(name)) return [{ name, text: buf.toString("utf8") }];
  throw new Error("unknown_file");
}

/** Keeps someone's places (new ones added, ones already there left as they are). */
export async function savePlaces(admin: SupabaseClient, userId: string, importId: string, places: SavedPlace[]): Promise<number> {
  const rows = places.map((p) => ({
    user_id: userId,
    import_id: importId,
    list_name: p.list.slice(0, 200),
    name: p.name.slice(0, 300),
    address: p.address,
    note: p.note,
    url: p.url,
    lat: p.lat,
    lng: p.lng,
    country_code: p.countryCode,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    await admin.from("google_saved_places").upsert(rows.slice(i, i + 500), { onConflict: "user_id,list_name,name,url", ignoreDuplicates: true });
  }
  return rows.length;
}

/** Reads an uploaded Takeout file into a new import. */
export async function importUpload(admin: SupabaseClient, userId: string, fileName: string, buf: Buffer): Promise<{ places: number }> {
  const places = placesFromFiles(filesOf(fileName, buf));
  const { data: imp, error } = await admin.from("google_imports").insert({ user_id: userId, source: "takeout", status: "ready", places: places.length, finished_at: new Date().toISOString() }).select("id").single();
  if (error || !imp) throw new Error("import_failed");
  await savePlaces(admin, userId, imp.id as string, places);
  return { places: places.length };
}

type ImportRow = { id: string; user_id: string; status: string; job_id: string | null; token_enc: string | null; created_at: string };

/**
 * Checks a Data Portability import: still being prepared, or ready (its
 * archive is read, the places kept, Google's access ended and the token
 * dropped), or failed. Gives up after two days.
 */
export async function checkPortability(admin: SupabaseClient, imp: ImportRow): Promise<"pending" | "ready" | "failed"> {
  if (imp.status !== "pending") return imp.status as "ready" | "failed";
  const fail = async (error: string) => {
    await admin.from("google_imports").update({ status: "failed", error, token_enc: null, job_id: null, finished_at: new Date().toISOString() }).eq("id", imp.id);
    return "failed" as const;
  };
  const refresh = imp.token_enc ? openToken(imp.token_enc) : null;
  if (!refresh || !imp.job_id) return fail("no_token");
  if (Date.now() - Date.parse(imp.created_at) > 2 * 86_400_000) return fail("timeout");
  let access: string;
  try {
    access = (await refreshAccess(refresh)).access_token;
  } catch {
    return fail("token_refused");
  }
  const st = await archiveState(access, imp.job_id).catch(() => null);
  if (!st || st.state === "IN_PROGRESS" || st.state === "STATE_UNSPECIFIED") return "pending";
  if (st.state !== "COMPLETE") {
    await endAccess(access);
    return fail(st.state.toLowerCase());
  }
  const files: { name: string; text: string }[] = [];
  for (const url of st.urls) {
    const r = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    try {
      files.push(...filesOf(new URL(url).pathname.split("/").pop() ?? "archive.zip", buf));
    } catch {}
  }
  const places = placesFromFiles(files);
  await savePlaces(admin, imp.user_id, imp.id, places);
  await endAccess(access);
  await admin.from("google_imports").update({ status: "ready", places: places.length, token_enc: null, job_id: null, finished_at: new Date().toISOString() }).eq("id", imp.id);
  return "ready";
}

/** Pending imports, checked by the five-minute job. */
export async function checkPendingImports(admin: SupabaseClient, max = 10): Promise<number> {
  const { data } = await admin.from("google_imports").select("id, user_id, status, job_id, token_enc, created_at").eq("status", "pending").order("created_at").limit(max);
  let done = 0;
  for (const imp of (data ?? []) as ImportRow[]) if ((await checkPortability(admin, imp).catch(() => "pending")) !== "pending") done++;
  return done;
}

// ---------------------------------------------------------------- per trip

const shapes = new Map<string, Feature<Geometry> | null>();
async function shapeOf(code: string): Promise<Feature<Geometry> | null> {
  if (shapes.has(code)) return shapes.get(code)!;
  const f = await fetch(`https://expandiax.com/data/shapes/${code}.json`, { next: { revalidate: 60 * 60 * 24 * 30 } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { shape?: Geometry } | null) => (d?.shape ? ({ type: "Feature", properties: {}, geometry: d.shape } as Feature<Geometry>) : null))
    .catch(() => null);
  shapes.set(code, f);
  return f;
}

export type GooglePlaceOffer = { id: string; name: string; address: string; note: string; url: string | null; lat: number | null; lng: number | null; category: PlaceCategory };
export type GoogleListOffer = { name: string; total: number; places: GooglePlaceOffer[] };

type Row = { id: string; list_name: string; name: string; address: string; note: string; url: string | null; lat: number | null; lng: number | null; country_code: string | null; looked_up: boolean; missed_in: string[] };

/**
 * Someone's Google lists, each with its places in this country. Places
 * Google gave without a location (saved lists only have names) are looked
 * up by name in the country, a few dozen at a time, lists that mention the
 * country or its towns first; `unchecked` says how many are left.
 */
export async function listsForCountry(
  admin: SupabaseClient,
  userId: string,
  code: string,
  hints: string[],
  lookupBudget = 40
): Promise<{ lists: GoogleListOffer[]; unchecked: number }> {
  const { data } = await admin.from("google_saved_places").select("id, list_name, name, address, note, url, lat, lng, country_code, looked_up, missed_in").eq("user_id", userId).limit(5000);
  const rows = (data ?? []) as Row[];
  const shape = await shapeOf(code);
  const inCountry = new Set<string>();
  const unknown: Row[] = [];
  for (const r of rows) {
    if (r.country_code) {
      if (r.country_code === code) inCountry.add(r.id);
    } else if (r.lat !== null && r.lng !== null) {
      if (shape && geoContains(shape, [r.lng, r.lat])) inCountry.add(r.id);
    } else if (!r.looked_up && !(r.missed_in ?? []).includes(code)) unknown.push(r);
  }
  // Look up the most likely first: lists named after the country or a town.
  const words = hints.map((h) => h.toLowerCase()).filter((h) => h.length > 2);
  const likely = (r: Row) => words.some((w) => r.list_name.toLowerCase().includes(w) || r.note.toLowerCase().includes(w));
  unknown.sort((a, b) => Number(likely(b)) - Number(likely(a)));
  const batch = unknown.slice(0, lookupBudget);
  for (let i = 0; i < batch.length; i += 6) {
    await Promise.all(
      batch.slice(i, i + 6).map(async (r) => {
        const hit = await locateIn(r.name, code).catch(() => undefined);
        if (hit === undefined) return; // the search failed: try again next time
        if (!hit) {
          await admin.from("google_saved_places").update({ missed_in: [...(r.missed_in ?? []), code] }).eq("id", r.id);
          return;
        }
        r.lat = hit.lat;
        r.lng = hit.lng;
        r.address = r.address || hit.address;
        inCountry.add(r.id);
        await admin.from("google_saved_places").update({ lat: hit.lat, lng: hit.lng, address: r.address, country_code: code, looked_up: true }).eq("id", r.id);
      })
    );
  }
  const byList = new Map<string, { total: number; places: GooglePlaceOffer[] }>();
  for (const r of rows) {
    const l = byList.get(r.list_name) ?? byList.set(r.list_name, { total: 0, places: [] }).get(r.list_name)!;
    l.total += 1;
    if (inCountry.has(r.id)) l.places.push({ id: r.id, name: r.name, address: r.address, note: r.note, url: r.url, lat: r.lat, lng: r.lng, category: categoryFromText(`${r.name} ${r.note}`) });
  }
  const lists = [...byList.entries()]
    .map(([name, l]) => ({ name, ...l }))
    .sort((a, b) => b.places.length - a.places.length || a.name.localeCompare(b.name));
  return { lists, unchecked: Math.max(0, unknown.length - batch.length) };
}
