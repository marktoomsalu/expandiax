import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { plansOn } from "@/lib/plans/release";
import { coordsFromUrl, nameFromUrl } from "@/lib/plans/googleSaved";
import { categoryFromText } from "@/lib/plans/core";

// A place shared or copied from Google Maps (maps.app.goo.gl/…, google.com/maps/place/…):
// short links are followed to the full one (only its address, nothing else
// is read), and the place's name and location are taken from it.
const GOOGLE = /^https:\/\/((www\.|maps\.)?google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.[a-z.]+)/i;

export async function GET(request: NextRequest) {
  if (!(await getAuthUser()) || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let url = (request.nextUrl.searchParams.get("url") ?? "").trim();
  if (!GOOGLE.test(url)) return NextResponse.json({ error: "not_google_maps" }, { status: 400 });
  // Follow at most five redirects ourselves, staying on Google.
  for (let i = 0; i < 5 && !nameFromUrl(url) && !coordsFromUrl(url); i++) {
    const r = await fetch(url, { redirect: "manual", cache: "no-store" }).catch(() => null);
    const next = r?.headers.get("location");
    if (!next) break;
    const abs = new URL(next, url).toString();
    if (!/^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl)\//i.test(abs)) break;
    url = abs;
  }
  const name = nameFromUrl(url);
  const at = coordsFromUrl(url);
  if (!name) return NextResponse.json({ error: "no_place" }, { status: 422 });
  return NextResponse.json({ place: { name, lat: at?.lat ?? null, lng: at?.lng ?? null, url: url.slice(0, 1000), category: categoryFromText(name) } });
}
