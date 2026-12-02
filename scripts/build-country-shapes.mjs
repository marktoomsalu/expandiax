// One small outline file per country for the country maps and their Story
// pictures (public/data/shapes/<CODE>.json): the 50m world, as GeoJSON,
// coordinates rounded to 0.01° (≈1 km, finer than the 50m data itself).
// Neighbours come along as plain land (from the coarser 110m world: they're
// only background), so a country isn't floating alone.
// Run: node scripts/build-country-shapes.mjs
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { feature } from "topojson-client";
import { geoBounds } from "d3-geo";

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
const t110 = JSON.parse(readFileSync("public/data/world-110m.json", "utf8"));
const coarse = feature(t110, t110.objects.countries).features.filter((x) => x.geometry && x.id !== "010");
const coarseBoxes = coarse.map((f) => geoBounds(f));
const r1 = (n) => Math.round(n * 20) / 20;
const roundCoarse = (g) => ({
  type: g.type,
  coordinates:
    g.type === "Polygon"
      ? g.coordinates.map((ring) => ring.map(([x, y]) => [r1(x), r1(y)]))
      : g.coordinates.map((poly) => poly.map((ring) => ring.map(([x, y]) => [r1(x), r1(y)]))),
});
const boxes = all.map((f) => geoBounds(f));
const near = (a, b, m) => !(a[1][0] + m < b[0][0] || b[1][0] + m < a[0][0] || a[1][1] + m < b[0][1] || b[1][1] + m < a[0][1]);

mkdirSync("public/data/shapes", { recursive: true });
let n = 0;
let bytes = 0;
all.forEach((f, i) => {
  const code = byNumeric.get(String(f.id).padStart(3, "0"));
  if (!code) return;
  const box = boxes[i];
  const span = Math.max(box[1][0] - box[0][0], box[1][1] - box[0][1]);
  // Big countries (Russia, Canada…) wrap the date line or span half the map: no neighbours.
  const neighbours =
    span > 60 ? [] : coarse.filter((g, j) => String(g.id) !== String(f.id) && near(box, coarseBoxes[j], Math.max(2, span * 0.6))).map((g) => roundCoarse(g.geometry));
  const out = JSON.stringify({ code, shape: round(f.geometry), neighbours });
  writeFileSync(`public/data/shapes/${code}.json`, out);
  n++;
  bytes += out.length;
});
console.log(`${n} countries, ${Math.round(bytes / 1024)} KB in all, ${Math.round(bytes / n / 1024)} KB each on average`);
