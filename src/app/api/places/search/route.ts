import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { autocomplete, placesConfigured } from "@/lib/plans/googlePlaces";
import { searchAnywhere, searchPlacesIn } from "@/lib/plans/placeSearch";
import type { PlaceOption } from "@/lib/plans/core";

export const dynamic = "force-dynamic";

// Places as someone types, for planning: from Google Maps, or OpenStreetMap
// until Google is set up. `mode=stop` is a trip's stops (anywhere: a
// country, a town, a hotel); `mode=place` a list's places near the trip.
export async function GET(request: NextRequest) {
  if (!(await getAuthUser()) || !(await plansOn())) return NextResponse.json({ items: [] }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").slice(0, 120);
  const session = /^[0-9a-f-]{36}$/i.test(sp.get("session") ?? "") ? sp.get("session")! : crypto.randomUUID();
  const countries = (sp.get("cc") ?? "").toUpperCase().split(",").filter((c) => /^[A-Z]{2}$/.test(c));
  const [lat, lng] = (sp.get("near") ?? "").split(",").map(Number);
  const near = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && sp.get("near") ? { lat, lng, radiusKm: 30 } : undefined;
  const mode = sp.get("mode") === "stop" ? "stop" : "place";

  if (placesConfigured()) {
    try {
      const found = await autocomplete(q, session, mode === "stop" ? {} : { near, countries });
      return NextResponse.json({ google: true, items: found.map((s): PlaceOption => ({ id: s.placeId, main: s.main, secondary: s.secondary, kind: s.kind, google: true })) });
    } catch (e) {
      console.error("places search", e instanceof Error ? e.message : e);
    }
  }
  const osm = mode === "stop" ? await searchAnywhere(q) : countries[0] ? await searchPlacesIn(q, countries[0]) : [];
  return NextResponse.json({
    google: false,
    items: osm.map(
      (h): PlaceOption => ({
        id: `osm:${h.lat},${h.lng}`,
        main: h.name,
        secondary: h.address,
        kind: "kind" in h ? (h.kind as string) : "Place",
        google: false,
        place: { placeId: null, name: h.name, address: h.address, lat: h.lat, lng: h.lng, countryCode: h.countryCode, scale: "scale" in h ? (h.scale as "country" | "area" | "place") : "place", category: h.category, kind: "kind" in h ? (h.kind as string) : "Place" },
      })
    ),
  });
}
