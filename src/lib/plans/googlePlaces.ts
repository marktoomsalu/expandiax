import "server-only";
import type { PlaceCategory } from "./core";

// Places from Google Maps (Places API, New) for planning: what's typed as
// you type (Autocomplete), the place picked (Place Details, only the
// cheaper "Essentials" fields: the name comes from the suggestion), and
// places to eat near an event's venue (Nearby Search).
//
// Google's rules: results show "Results from Google Maps"; only the place
// ID is kept for good, everything else is fetched again when needed or
// is what the person chose to write into their own list.
//
// The key is GOOGLE_PLACES_API_KEY (Places API (New) only, with a daily
// quota set in Google Cloud). Without it, search falls back to
// OpenStreetMap (placeSearch.ts).

const API = "https://places.googleapis.com/v1";

export const placesConfigured = () => !!process.env.GOOGLE_PLACES_API_KEY;

export type PlaceSuggestion = { placeId: string; main: string; secondary: string; kind: string };

export type PickedPlace = {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  countryCode: string | null;
  /** A whole country, a town or region, or one place (a café, a hotel). */
  scale: "country" | "area" | "place";
  category: PlaceCategory;
  kind: string;
};

export type NearbyPlace = { placeId: string; name: string; address: string; lat: number; lng: number; category: PlaceCategory; kind: string };

async function call<T>(path: string, init: { method: "GET" | "POST"; fields?: string; body?: unknown }): Promise<T> {
  const r = await fetch(`${API}/${path}`, {
    method: init.method,
    headers: {
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY ?? "",
      "Content-Type": "application/json",
      ...(init.fields ? { "X-Goog-FieldMask": init.fields } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`places_${r.status} ${(await r.text().catch(() => "")).slice(0, 200)}`);
  return (await r.json()) as T;
}

const AREA_TYPES = ["locality", "sublocality", "postal_town", "administrative_area_level_1", "administrative_area_level_2", "administrative_area_level_3", "colloquial_area", "archipelago", "natural_feature", "island", "neighborhood", "geocode"];

/** A place's Google types as words people know ("Island", "Town", "Café"). */
export function kindOf(types: string[]): string {
  const t = new Set(types);
  if (t.has("country")) return "Country";
  if (t.has("archipelago") || t.has("island")) return "Island";
  if (t.has("locality") || t.has("postal_town")) return "Town";
  if (t.has("administrative_area_level_1") || t.has("administrative_area_level_2")) return "Region";
  if (t.has("airport")) return "Airport";
  if (t.has("national_park")) return "National park";
  if (t.has("natural_feature")) return "Nature";
  if (t.has("neighborhood") || t.has("sublocality")) return "Area";
  const c = categoryFromGoogle(types);
  return c === "place" ? "Place" : CATEGORY_WORD[c];
}

const CATEGORY_WORD: Record<PlaceCategory, string> = { sight: "Sight", food: "Restaurant", cafe: "Café", drink: "Bar", nature: "Nature", beach: "Beach", activity: "Thing to do", shop: "Shop", stay: "Stay", place: "Place" };

export function categoryFromGoogle(types: string[]): PlaceCategory {
  const t = new Set(types);
  const any = (...xs: string[]) => xs.some((x) => t.has(x));
  if (any("beach")) return "beach";
  if (any("cafe", "coffee_shop", "bakery", "tea_house", "dessert_shop", "ice_cream_shop", "cafeteria")) return "cafe";
  if (any("bar", "pub", "wine_bar", "night_club", "cocktail_bar", "brewery")) return "drink";
  if (any("restaurant", "meal_takeaway", "food_court") || types.some((x) => x.endsWith("_restaurant"))) return "food";
  if (any("lodging", "hotel", "hostel", "resort_hotel", "bed_and_breakfast", "guest_house", "motel", "campground", "inn")) return "stay";
  if (any("museum", "art_gallery", "tourist_attraction", "historical_landmark", "historical_place", "monument", "church", "place_of_worship", "castle", "cultural_landmark", "plaza")) return "sight";
  if (any("park", "national_park", "hiking_area", "natural_feature", "garden", "botanical_garden", "state_park", "lake", "mountain_peak")) return "nature";
  if (any("store", "shopping_mall", "market", "book_store", "clothing_store", "gift_shop")) return "shop";
  if (any("amusement_park", "zoo", "aquarium", "movie_theater", "spa", "stadium", "concert_hall", "performing_arts_theater", "bowling_alley", "water_park", "marina", "tour_agency")) return "activity";
  return "place";
}

function scaleOf(types: string[]): PickedPlace["scale"] {
  if (types.includes("country")) return "country";
  return types.some((t) => AREA_TYPES.includes(t)) && !types.includes("establishment") ? "area" : "place";
}

/**
 * Suggestions as someone types. `session` ties the typing and the pick
 * together (Google bills them as one). Near a point or inside countries
 * when given (a trip's list).
 */
export async function autocomplete(input: string, session: string, opts: { near?: { lat: number; lng: number; radiusKm?: number }; countries?: string[]; areasOnly?: boolean } = {}): Promise<PlaceSuggestion[]> {
  const q = input.trim().slice(0, 120);
  if (q.length < 2) return [];
  const body: Record<string, unknown> = { input: q, sessionToken: session, languageCode: "en" };
  if (opts.near) body.locationBias = { circle: { center: { latitude: opts.near.lat, longitude: opts.near.lng }, radius: Math.min(50_000, (opts.near.radiusKm ?? 30) * 1000) } };
  if (opts.countries?.length) body.includedRegionCodes = opts.countries.slice(0, 15).map((c) => c.toLowerCase());
  type R = { suggestions?: { placePrediction?: { placeId: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } }; types?: string[] } }[] };
  const r = await call<R>("places:autocomplete", { method: "POST", body });
  return (r.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => !!p?.placeId)
    .map((p) => ({ placeId: p.placeId, main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "", secondary: p.structuredFormat?.secondaryText?.text ?? "", kind: kindOf(p.types ?? []) }))
    .filter((p) => p.main)
    .slice(0, 6);
}

/** The place picked from the suggestions: where it is and in which country. */
export async function pickPlace(placeId: string, session: string, name: string): Promise<PickedPlace | null> {
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) return null;
  type R = { id: string; formattedAddress?: string; location?: { latitude: number; longitude: number }; types?: string[]; addressComponents?: { shortText?: string; types?: string[] }[] };
  const r = await call<R>(`places/${placeId}?sessionToken=${encodeURIComponent(session)}&languageCode=en`, { method: "GET", fields: "id,formattedAddress,location,types,addressComponents" });
  if (!r.location) return null;
  const types = r.types ?? [];
  const country = r.addressComponents?.find((c) => c.types?.includes("country"))?.shortText?.toUpperCase() ?? null;
  return {
    placeId: r.id,
    name: name.trim().slice(0, 200) || (r.formattedAddress ?? "").split(",")[0],
    address: (r.formattedAddress ?? "").slice(0, 300),
    lat: r.location.latitude,
    lng: r.location.longitude,
    countryCode: country && /^[A-Z]{2}$/.test(country) ? country : null,
    scale: scaleOf(types),
    category: categoryFromGoogle(types),
    kind: kindOf(types),
  };
}

/** The first place Google finds for some words ("Harbour Arena, Tallinn"): an event's venue. */
export async function findPlace(text: string): Promise<PickedPlace | null> {
  const session = crypto.randomUUID();
  const [first] = await autocomplete(text, session);
  return first ? pickPlace(first.placeId, session, first.main) : null;
}

/** Places of some kinds near a point (food before a show), nearest first. */
export async function nearbyPlaces(lat: number, lng: number, kinds: string[], radiusM = 900, max = 6): Promise<NearbyPlace[]> {
  type R = { places?: { id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; types?: string[]; primaryType?: string }[] };
  const r = await call<R>("places:searchNearby", {
    method: "POST",
    fields: "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryType",
    body: { includedTypes: kinds, maxResultCount: max, rankPreference: "DISTANCE", languageCode: "en", locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } } },
  });
  return (r.places ?? [])
    .filter((p) => p.location && p.displayName?.text)
    .map((p) => ({
      placeId: p.id,
      name: p.displayName!.text!,
      address: (p.formattedAddress ?? "").split(",").slice(0, 2).join(","),
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      category: categoryFromGoogle(p.types ?? []),
      kind: kindOf(p.primaryType ? [p.primaryType, ...(p.types ?? [])] : (p.types ?? [])),
    }));
}
