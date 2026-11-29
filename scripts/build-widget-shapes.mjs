// Country outlines for the Home Screen widgets (ios/App/ExpandiaXWidgets/countries.json):
// the same 110m world the app's maps use, keyed by ISO code, as rings of
// [lon, lat] rounded to 0.1°. Countries too small to have a shape at 110m
// (Malta, Singapore, …) get a dot at their 50m centroid instead.
// Run: node scripts/build-widget-shapes.mjs
import { readFileSync, writeFileSync } from "fs";
import { feature } from "topojson-client";
import { geoCentroid } from "d3-geo";

const countries = JSON.parse(readFileSync("src/data/countries.json", "utf8"));
const byNumeric = new Map(countries.map((c) => [c.numeric, c.code]));
const load = (f) => {
  const t = JSON.parse(readFileSync(f, "utf8"));
  return feature(t, t.objects.countries).features.filter((x) => x.geometry && x.id !== "010");
};
const r = (n) => Math.round(n * 10) / 10;

const shapes = {};
for (const f of load("public/data/world-110m.json")) {
  const code = byNumeric.get(String(f.id).padStart(3, "0"));
  const g = f.geometry;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const rings = [];
  for (const poly of polys) {
    const ring = poly[0].map(([x, y]) => [r(x), r(y)]).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
    if (ring.length >= 4) rings.push(ring);
  }
  // Land without a country code (e.g. disputed areas) still draws, as plain land.
  const key = code ?? `_${f.id}`;
  shapes[key] = [...(shapes[key] ?? []), ...rings];
}
const dots = {};
for (const f of load("public/data/world-50m.json")) {
  const code = byNumeric.get(String(f.id).padStart(3, "0"));
  if (code && !shapes[code]) dots[code] = geoCentroid(f).map(r);
}
writeFileSync("ios/App/ExpandiaXWidgets/countries.json", JSON.stringify({ shapes, dots }));
console.log(Object.keys(shapes).length, "shapes,", Object.keys(dots).length, "dots");
