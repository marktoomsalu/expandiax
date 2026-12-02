import type { NextRequest } from "next/server";
import { MAP_STORY_LOOKS, renderCountryMapStory, type MapStoryLook } from "@/lib/countryMapStory";
import { SAMPLE_ITALY, SAMPLE_SUMMARY } from "@/lib/countryMapSample";

export const runtime = "nodejs";

/** The country map Story picture with example places (design preview only). */
export async function GET(request: NextRequest) {
  const look = (request.nextUrl.searchParams.get("look") ?? "night") as MapStoryLook;
  if (!MAP_STORY_LOOKS.includes(look)) return new Response("Not found", { status: 404 });
  const origin = request.nextUrl.origin;
  const places = SAMPLE_ITALY.map((p) => ({ ...p, photo: p.photo?.startsWith("/") ? `${origin}${p.photo}` : p.photo }));
  const res = await renderCountryMapStory({ look, code: "IT", name: "Italy", flag: "🇮🇹", places, summary: SAMPLE_SUMMARY });
  // Same picture for everyone: made once, then served from the edge.
  res.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
  return res;
}
