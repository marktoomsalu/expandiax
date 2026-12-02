// One small outline file per country for the country map
// (public/data/shapes/<CODE>.json): the 50m world's outline, as GeoJSON,
// coordinates rounded to 0.01° (≈1 km, finer than the 50m data itself).
// The map uses it to frame the country and to quieten everything around it.
// Run: node scripts/build-country-shapes.mjs
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { feature } from "topojson-client";

const countries = JSON.parse(readFileSync("src/data/countries.json", "utf8"));
const byNumeric = new Map(countries.map((c) => [c.numeric, c.code]));
const t = JSON.parse(readFileSync("public/data/world-50m.json", "utf8"));
const all = feature(t, t.objects.countries).features.filter((x) => x.geometry && x.id !== "010");
const r = (n) => Math.round(n * 100) / 100;
const round = (g) => ({
  type: g.type,
  coordinates:
    g.type === "Polygon"
      ? g.coordinates.map((ring) => ring.map(([x, y]) => [r(x), r(y)]))
      : g.coordinates.map((poly) => poly.map((ring) => ring.map(([x, y]) => [r(x), r(y)]))),
});

mkdirSync("public/data/shapes", { recursive: true });
let n = 0;
let bytes = 0;
all.forEach((f) => {
  const code = byNumeric.get(String(f.id).padStart(3, "0"));
  if (!code) return;
  const out = JSON.stringify({ code, shape: round(f.geometry) });
  writeFileSync(`public/data/shapes/${code}.json`, out);
  n++;
  bytes += out.length;
});
console.log(`${n} countries, ${Math.round(bytes / 1024)} KB in all, ${Math.round(bytes / n / 1024)} KB each on average`);
