import type { MultiPolygon, Polygon } from "geojson";

// A country's outline (public/data/shapes/<CODE>.json, made by
// scripts/build-country-shapes.mjs from the 50m world).
export type CountryShapes = { code: string; shape: Polygon | MultiPolygon };
