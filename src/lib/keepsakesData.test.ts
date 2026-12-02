import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/signedMedia", () => ({ signMedia: async <T,>(d: T) => d }));
vi.mock("@/lib/locatePlaces", () => ({ locatePlaces: async <T,>(_s: unknown, rows: T[]) => rows }));

import { loadKeepsakes } from "./keepsakesData";

// A made-up account: three countries, trips with their own words, events, one friend.
const media = (id: string, visit: string, country: string) => ({ id, visited_country_id: country, country_visit_id: visit, city_id: null, storage_path: id, public_url: `https://x.supabase.co/storage/v1/object/sign/${id}.jpg`, media_type: "image", caption: "", display_order: 0, focal_x: null, focal_y: null, created_at: "" });
const visit = (id: string, country: string, from: string, highlight = "", title = "") => ({ id, visited_country_id: country, is_public: true, cover_media_id: null, year: Number(from.slice(0, 4)), visited_from: from, visited_to: from, date_precision: "day", highlight, title, kind: "trip", spotify_track_id: null, spotify_track_name: null, spotify_track_artist: null, spotify_track_image: null });
const city = (id: string, visitId: string, country: string, name: string, lat: number, lng: number, position = 0) => ({ id, visited_country_id: country, country_visit_id: visitId, city_name: name, arrived: null, departed: null, position, lat, lng });

const COUNTRIES = [
  { id: "c-it", user_id: "me", country_code: "IT", country_name: "Italy", cover_media_id: null, country_visits: [visit("v1", "c-it", "2023-07-02", "We jumped into the sea twice before breakfast.", "Cinque Terre")], country_cities: [city("x1", "v1", "c-it", "Vernazza", 44.13, 9.68), city("x2", "v1", "c-it", "Florence", 43.77, 11.25, 1), city("x3", "v1", "c-it", "Siena", 43.32, 11.33, 2)], country_media: [media("m1", "v1", "c-it")] },
  { id: "c-is", user_id: "me", country_code: "IS", country_name: "Iceland", cover_media_id: null, country_visits: [visit("v2", "c-is", "2022-07-18", "Black sand and not a cloud all day.")], country_cities: [city("x4", "v2", "c-is", "Vík", 63.4, -19), city("x5", "v2", "c-is", "Reykjavík", 64.1, -21.9, 1)], country_media: [media("m2", "v2", "c-is")] },
  { id: "c-ee", user_id: "me", country_code: "EE", country_name: "Estonia", cover_media_id: null, country_visits: [visit("v3", "c-ee", "2020-01-05")], country_cities: [], country_media: [] },
];
const EVENTS = [
  { id: "e1", user_id: "me", event_type: "concert", title: "Luna Vale", subtitle: "Balcony", event_date: "2025-07-26", venue: "Harbour Arena", city: "Oslo", country_code: "NO", country_name: "Norway", rating: 10, review: "", highlight: "Paper Moons, acoustic", notes: "", event_media: [] },
  { id: "e2", user_id: "me", event_type: "sport", title: "Finland 2 – 1 Estonia", subtitle: "", event_date: "2024-07-31", venue: "Olympic Stadium", city: "Helsinki", country_code: "FI", country_name: "Finland", rating: 7, review: "", highlight: "", notes: "", event_media: [] },
];

function fakeSupabase() {
  const result = (table: string) => {
    switch (table) {
      case "profiles":
        return { data: { username: "maya", display_name: "Maya Laurent", home_country_code: "EE" } };
      case "visited_countries":
        return { data: COUNTRIES };
      case "events":
        return { data: EVENTS };
      case "follows":
        return { data: [{ followee_id: "f1" }] };
      default:
        return { data: [] };
    }
  };
  // Each query: chainable, and awaitable at any point.
  const q = (table: string, cols = "") => {
    const r =
      table === "visited_countries" && cols.startsWith("user_id")
        ? { data: [{ user_id: "f1", country_code: "IT" }, { user_id: "f1", country_code: "JP" }] }
        : table === "profiles" && cols.includes("id,")
          ? { data: [{ id: "f1", display_name: "Mia Tamm", username: "mia" }] }
          : result(table);
    const chain: Record<string, unknown> = {};
    for (const k of ["eq", "in", "order", "limit"]) chain[k] = () => chain;
    chain.single = () => Promise.resolve(r);
    chain.then = (ok: (v: unknown) => unknown) => Promise.resolve(r).then(ok);
    return chain;
  };
  return { from: (table: string) => ({ select: (cols: string) => q(table, cols) }) };
}

describe("loadKeepsakes", () => {
  it("makes every keepsake from an account's own memories", async () => {
    const d = await loadKeepsakes(fakeSupabase() as never, "me");
    expect(d.own).toBe(true);
    expect(d.name).toBe("Maya");
    expect(d.world).toEqual(["IT", "IS", "EE"]);
    expect(d.home).toBe("EE");
    // A small photo for the countries with one, through the image resizer
    expect(Object.keys(d.countryPhoto).sort()).toEqual(["IS", "IT"]);
    expect(d.countryPhoto.IT).toMatch(/^\/_next\/image\?url=.*&w=384/);
    // Italy has the most places, then Iceland
    expect(Object.keys(d.countryMaps)).toEqual(["IT", "IS"]);
    expect(d.countryMaps.IT.places.map((p) => p.name)).toEqual(["Vernazza", "Florence", "Siena"]);
    // Stubs: the best-loved first, rating out of ten as five stars
    expect(d.events.map((e) => e.title)).toEqual(["Luna Vale", "Finland 2 – 1 Estonia"]);
    expect(d.events[0]).toMatchObject({ kind: "Concert", date: "26 · 07 · 2025", seat: "Balcony", rating: 5 });
    expect(d.events[1].kind).toBe("Match");
    // The calendar picks July (four memories), for next year
    expect(d.calendar.month).toBe("July");
    expect(d.calendar.year).toBe(new Date().getFullYear() + 1);
    expect(d.calendar.memories.map((m) => m.day)).toEqual([2, 18, 26, 31]);
    // The friend sharing the most countries; postcards from trips with words and a photo
    expect(d.friend).toEqual({ name: "Mia", codes: ["IT", "JP"] });
    expect(d.postcards.map((p) => p.place)).toEqual(["Vernazza", "Vík"]);
    expect(d.postcards[0]).toMatchObject({ date: "02 JUL 2023", to: "Mia" });
    // Magnets: each country and the year first there, oldest first
    expect(d.magnets).toEqual([
      { code: "EE", year: 2020 },
      { code: "IS", year: 2022 },
      { code: "IT", year: 2023 },
    ]);
    expect(d.examples).toEqual([]);
  });

  it("leaves to the example only what isn't there yet", async () => {
    const empty = fakeSupabase();
    const from = empty.from;
    empty.from = (t: string) => (t === "events" || t === "follows" ? { select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [] }) }) }), then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [] }).then(ok) }) } : from(t)) as never;
    const d = await loadKeepsakes(empty as never, "me");
    expect(d.examples).toContain("stubs");
    expect(d.examples).toContain("ourworld");
    expect(d.examples).not.toContain("atlas");
  });
});
