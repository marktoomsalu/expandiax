import { unstable_cache } from "next/cache";
import type { PlaceCategory } from "./core";

// Suggestions for a trip: Wikivoyage's own listings for a destination (its
// "See", "Do", "Eat" and "Drink" sections), CC BY-SA, so the page says
// where they come from. Fetched once a week per destination.

export type Suggestion = {
  name: string;
  category: PlaceCategory;
  kind: "see" | "do" | "eat" | "drink";
  text: string;
  image: string | null;
  lat: number | null;
  lng: number | null;
  url: string | null;
  destination: string;
};

const KIND_CATEGORY: Record<Suggestion["kind"], PlaceCategory> = { see: "sight", do: "activity", eat: "food", drink: "drink" };

/** The {{see|…}} / {{listing|type=eat|…}} templates in a page's wikitext, as fields. */
export function listingTemplates(wikitext: string): { kind: string; fields: Record<string, string> }[] {
  const out: { kind: string; fields: Record<string, string> }[] = [];
  const open = /\{\{\s*(see|do|eat|drink|listing|buy|sleep)\s*\|/gi;
  let m: RegExpExecArray | null;
  while ((m = open.exec(wikitext))) {
    // Find the matching close, minding templates and links inside.
    let depth = 1;
    let i = m.index + 2;
    while (i < wikitext.length && depth > 0) {
      if (wikitext.startsWith("{{", i)) {
        depth++;
        i += 2;
      } else if (wikitext.startsWith("}}", i)) {
        depth--;
        i += 2;
      } else i++;
    }
    const body = wikitext.slice(m.index + m[0].length, i - 2);
    open.lastIndex = i;
    out.push({ kind: m[1].toLowerCase(), fields: splitFields(body) });
  }
  return out;
}

function splitFields(body: string): Record<string, string> {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "{{" || two === "[[") {
      depth++;
      cur += two;
      i++;
    } else if ((two === "}}" || two === "]]") && depth > 0) {
      depth--;
      cur += two;
      i++;
    } else if (body[i] === "|" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += body[i];
  }
  parts.push(cur);
  const fields: Record<string, string> = {};
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq < 0) continue;
    fields[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim();
  }
  return fields;
}

/** Wiki markup as plain text: links' words, no bold/italics, no templates or refs. */
export function plainText(s: string): string {
  return s
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/gi, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+\s([^\]]*)\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A destination page's listings as suggestions: ones with words first, then ones with a picture. */
export function suggestionsFrom(wikitext: string, destination: string): Suggestion[] {
  const out: Suggestion[] = [];
  for (const t of listingTemplates(wikitext)) {
    const kind = (t.kind === "listing" ? (t.fields.type ?? "").toLowerCase() : t.kind) as Suggestion["kind"];
    if (!(kind in KIND_CATEGORY)) continue;
    const name = plainText(t.fields.name ?? "");
    if (!name || name.length > 120) continue;
    const lat = Number(t.fields.lat);
    const lng = Number(t.fields.long ?? t.fields.lng);
    const file = plainText(t.fields.image ?? "").replace(/^(file|image):/i, "");
    const url = (t.fields.url ?? "").trim();
    out.push({
      name,
      kind,
      category: KIND_CATEGORY[kind],
      text: plainText(t.fields.content ?? t.fields.description ?? "").slice(0, 280),
      image: file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=420` : null,
      lat: Number.isFinite(lat) && t.fields.lat ? lat : null,
      lng: Number.isFinite(lng) && (t.fields.long ?? t.fields.lng) ? lng : null,
      url: /^https:\/\//.test(url) ? url.slice(0, 1000) : null,
      destination,
    });
  }
  return out.sort((a, b) => Number(!!b.text) - Number(!!a.text) || Number(!!b.image) - Number(!!a.image));
}

const fetchPage = (title: string) =>
  unstable_cache(
    async (): Promise<string | null> => {
      const qs = new URLSearchParams({ action: "parse", page: title, prop: "wikitext", format: "json", formatversion: "2", redirects: "1" });
      const r = await fetch(`https://en.wikivoyage.org/w/api.php?${qs}`, { headers: { "User-Agent": "ExpandiaX/1.0 (https://expandiax.com)" } });
      if (!r.ok) throw new Error(`wikivoyage_${r.status}`);
      const d = (await r.json()) as { parse?: { wikitext?: string } };
      return d.parse?.wikitext ?? null;
    },
    ["wikivoyage", title.toLowerCase()],
    { revalidate: 60 * 60 * 24 * 7 }
  )();

/**
 * Suggestions for a trip: each town written on it (up to three), then the
 * country, until there are enough; mixed so sights, things to do and food
 * all show near the top.
 */
export async function tripSuggestions(towns: string[], countryName: string, limit = 18): Promise<Suggestion[]> {
  const titles = [...towns.slice(0, 3), countryName];
  const pages = await Promise.all(titles.map((t) => fetchPage(t).catch(() => null)));
  const all: Suggestion[] = [];
  const seen = new Set<string>();
  pages.forEach((text, i) => {
    if (!text) return;
    for (const s of suggestionsFrom(text, titles[i])) {
      const k = s.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      all.push(s);
    }
  });
  // Round-robin by kind: see, do, eat, drink, see…
  const byKind = (["see", "do", "eat", "drink"] as const).map((k) => all.filter((s) => s.kind === k));
  const mixed: Suggestion[] = [];
  for (let i = 0; mixed.length < limit && byKind.some((l) => l[i]); i++) for (const l of byKind) if (l[i] && mixed.length < limit) mixed.push(l[i]);
  return mixed;
}
