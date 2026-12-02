/* eslint-disable @next/next/no-img-element -- drawn into a picture (next/og), not a page */
import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { fitCountry, inOrder, labelled, photoPins, routesPath, shapePaths, tripRoutes, type CountryShapes, type MapPlace } from "@/lib/countryMap";
import { loadFont, loadWelcomeLogo } from "@/lib/memoryStory";

// A country as an Instagram Story picture (1080×1920): the same map as the
// app's country card (lib/countryMap), in one of three looks:
//   night    ExpandiaX purple, the country glowing, your photos as pins
//   postcard cream paper, plum outline: a print you'd frame
//   photo    your own best photo from there, darkened, the map on it like glass

export type MapStoryLook = "night" | "postcard" | "photo";
export const MAP_STORY_LOOKS: MapStoryLook[] = ["night", "postcard", "photo"];

const W = 1080;
const H = 1920;
const MAP = { x: 40, y: 560, w: 1000, h: 1080 };

const LOOK = {
  night: {
    bg: "radial-gradient(90% 60% at 50% 55%, #5a1650 0%, #2b0b2e 55%, #12041a 100%)",
    ink: "#ffffff",
    soft: "rgba(255,209,232,0.75)",
    neighbour: { fill: "rgba(255,255,255,0.05)", stroke: "rgba(255,255,255,0.12)" },
    country: { fill: "url(#f)", stroke: "#ffd1e8", glow: "rgba(250,81,162,0.28)" },
    journey: "#FA51A2",
    label: { color: "#ffffff", bg: "rgba(43,11,46,0.75)" },
    photos: true,
  },
  postcard: {
    bg: "linear-gradient(180deg, #fbf5f0 0%, #f6ece4 100%)",
    ink: "#2b0b2e",
    soft: "rgba(43,11,46,0.6)",
    neighbour: { fill: "#eee2d8", stroke: "#e2d3c7" },
    country: { fill: "#ffffff", stroke: "#2b0b2e", glow: "rgba(250,81,162,0.18)" },
    journey: "#FA51A2",
    label: { color: "#2b0b2e", bg: "rgba(255,255,255,0.0)" },
    photos: false,
  },
  photo: {
    bg: "#2b0b2e",
    ink: "#ffffff",
    soft: "rgba(255,255,255,0.8)",
    neighbour: { fill: "rgba(255,255,255,0.07)", stroke: "rgba(255,255,255,0.16)" },
    country: { fill: "rgba(255,255,255,0.16)", stroke: "#ffffff", glow: "rgba(255,255,255,0.22)" },
    journey: "#FA51A2",
    label: { color: "#ffffff", bg: "rgba(0,0,0,0.45)" },
    photos: true,
  },
} as const;

async function shapesFor(code: string): Promise<CountryShapes | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "public", "data", "shapes", `${code.toUpperCase()}.json`), "utf8"));
  } catch {
    return null;
  }
}

async function fetchImage(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

async function pinPhoto(url: string): Promise<string | null> {
  const buf = await fetchImage(url);
  if (!buf) return null;
  try {
    const out = await sharp(buf).rotate().resize(220, 220, { fit: "cover" }).jpeg({ quality: 78 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

async function backdrop(url: string | null): Promise<string | null> {
  if (!url) return null;
  const buf = await fetchImage(url);
  if (!buf) return null;
  try {
    const out = await sharp(buf).rotate().resize(540, 960, { fit: "cover" }).blur(6).modulate({ saturation: 1.15 }).jpeg({ quality: 75 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function renderCountryMapStory({
  look,
  code,
  name,
  flag,
  places,
  summary,
  heroPhoto,
}: {
  look: MapStoryLook;
  code: string;
  name: string;
  flag: string;
  places: MapPlace[];
  summary: string;
  /** For the photo look: the picture behind it (else the first place's photo). */
  heroPhoto?: string | null;
}): Promise<ImageResponse> {
  const L = LOOK[look];
  const ordered = inOrder(places);
  const shapes = await shapesFor(code);
  const pin = ordered.length > 8 ? 84 : 104;
  // Project first, so the photos chosen never sit on top of each other.
  const proj = shapes ? fitCountry(shapes, ordered, MAP.w, MAP.h, 90) : null;
  const pts = ordered.map((pl) => {
    const xy = proj?.([pl.lng, pl.lat]) ?? [MAP.w / 2, MAP.h / 2];
    return { ...pl, x: xy[0], y: xy[1] };
  });
  const pinned = L.photos ? photoPins(pts, pin) : new Set<string>();
  const withPhoto = pts.filter((p) => pinned.has(p.name));

  const [font, italic, inter, interBold, wordmark, back, ...photos] = await Promise.all([
    loadFont("Fraunces:opsz,wght@72,600"),
    loadFont("Fraunces:ital,opsz,wght@1,72,400"),
    loadFont("Inter:wght@400"),
    loadFont("Inter:wght@700"),
    loadWelcomeLogo(),
    look === "photo" ? backdrop(heroPhoto ?? withPhoto[0]?.photo ?? null) : Promise.resolve(null),
    ...withPhoto.map((p) => pinPhoto(p.photo!)),
  ]);
  const photoOf = new Map(withPhoto.map((p, i) => [p.name, photos[i]]));
  const fonts = [
    font && { name: "Fraunces", data: font, weight: 600 as const, style: "normal" as const },
    italic && { name: "Fraunces", data: italic, weight: 400 as const, style: "italic" as const },
    inter && { name: "Inter", data: inter, weight: 400 as const, style: "normal" as const },
    interBold && { name: "Inter", data: interBold, weight: 700 as const, style: "normal" as const },
  ].filter((f): f is NonNullable<typeof f> => !!f);

  // The map, drawn as one SVG picture; names and photos go on top of it.
  let mapSvg = "";
  let labels: ReturnType<typeof labelled> = [];
  if (shapes && proj) {
    const p = shapePaths(shapes, proj);
    const journey = routesPath(tripRoutes(pts).map((r) => r.map((q) => [q.x, q.y] as [number, number])));
    const dots = pts
      .filter((q) => !photoOf.get(q.name))
      .map((q) => `<circle cx="${q.x}" cy="${q.y}" r="22" fill="rgba(250,81,162,0.25)"/><circle cx="${q.x}" cy="${q.y}" r="11" fill="${q.lived ? "#FA51A2" : "#FB7822"}" stroke="#fff" stroke-width="4"/>`)
      .join("");
    mapSvg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP.w}" height="${MAP.h}" viewBox="0 0 ${MAP.w} ${MAP.h}">` +
      `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FA51A2" stop-opacity="0.26"/><stop offset="1" stop-color="#FB7822" stop-opacity="0.16"/></linearGradient>` +
      `<radialGradient id="fade" cx="50%" cy="50%" r="55%"><stop offset="0.55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>` +
      `<mask id="edge"><rect width="${MAP.w}" height="${MAP.h}" fill="url(#fade)"/></mask></defs>` +
      `<g mask="url(#edge)">` +
      p.neighbours.map((d) => `<path d="${d}" fill="${L.neighbour.fill}" stroke="${L.neighbour.stroke}" stroke-width="1.5"/>`).join("") +
      `</g>` +
      `<path d="${p.country}" fill="none" stroke="${L.country.glow}" stroke-width="18" stroke-linejoin="round"/>` +
      `<path d="${p.country}" fill="${L.country.fill}" stroke="${L.country.stroke}" stroke-opacity="0.85" stroke-width="3" stroke-linejoin="round"/>` +
      (journey ? `<path d="${journey}" fill="none" stroke="${L.journey}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${look === "postcard" ? "2 14" : "none"}" opacity="0.92"/>` : "") +
      dots +
      `</svg>`;
    labels = labelled(
      pts.map((q) => ({ x: q.x, y: q.y, name: q.name, weight: q.trips + (q.lived ? 2 : 0) })),
      MAP.w,
      17,
      44,
      photoOf.size ? pin / 2 + 12 : 26
    );
  }

  const years = summary;

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: W, height: H, position: "relative", background: L.bg, color: L.ink, fontFamily: "Inter" }}>
        {back && <img alt="" src={back} width={W} height={H} style={{ position: "absolute", top: 0, left: 0, width: W, height: H, objectFit: "cover" }} />}
        {look === "photo" && (
          <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", background: "linear-gradient(180deg, rgba(43,11,46,0.82) 0%, rgba(43,11,46,0.45) 40%, rgba(43,11,46,0.55) 75%, rgba(18,4,26,0.9) 100%)" }} />
        )}

        {/* Top: the wordmark, then the country */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 110 }}>
          <img alt="" src={wordmark} height={70} width={239} style={{ height: 70, width: 239 }} />
          <div style={{ display: "flex", marginTop: 64, fontSize: 30, letterSpacing: 9, color: L.soft, fontWeight: 700 }}>{`MY ${name.toUpperCase()}`}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 16, fontFamily: "Fraunces", fontStyle: "normal", fontWeight: 600, fontSize: name.length > 12 ? 104 : 128, lineHeight: 1 }}>
            <span style={{ marginRight: 26, fontSize: 96 }}>{flag}</span>
            {name}
          </div>
          <div style={{ display: "flex", marginTop: 26, fontSize: 38, color: L.soft }}>{years}</div>
        </div>

        {/* The map */}
        <div style={{ position: "absolute", left: MAP.x, top: MAP.y, width: MAP.w, height: MAP.h, display: "flex" }}>
          {mapSvg && <img alt="" src={`data:image/svg+xml;base64,${Buffer.from(mapSvg).toString("base64")}`} width={MAP.w} height={MAP.h} style={{ position: "absolute", top: 0, left: 0 }} />}
          {labels.map((l) => (
            <div
              key={l.name}
              style={{
                position: "absolute",
                top: l.y - 22,
                ...(l.anchor === "start" ? { left: l.x } : { right: MAP.w - l.x }),
                display: "flex",
                fontSize: 30,
                fontWeight: 700,
                color: L.label.color,
                background: L.label.bg,
                padding: L.label.bg.endsWith("0.0)") ? "0" : "4px 14px",
                borderRadius: 999,
              }}
            >
              {l.name}
            </div>
          ))}
          {pts.map((q) => {
            const src = photoOf.get(q.name);
            if (!src) return null;
            return (
              <img
                key={q.name}
                alt=""
                src={src}
                width={pin}
                height={pin}
                style={{ position: "absolute", left: q.x - pin / 2, top: q.y - pin / 2, width: pin, height: pin, borderRadius: pin, border: "6px solid #ffffff", objectFit: "cover", boxShadow: "0 10px 30px rgba(250,81,162,0.55)" }}
              />
            );
          })}
        </div>

        {/* Bottom */}
        <div style={{ position: "absolute", bottom: 110, left: 0, width: W, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Fraunces", fontStyle: "italic", fontSize: 46, color: L.ink }}>Your world, remembered.</div>
          <div style={{ display: "flex", marginTop: 12, fontSize: 30, color: L.soft, letterSpacing: 2 }}>expandiax.com</div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts, emoji: "twemoji" }
  );
}
