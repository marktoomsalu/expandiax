import type { StyleSpecification } from "maplibre-gl";
import type { MultiPolygon, Polygon } from "geojson";

// The country map's look: a quiet, paper-toned real map with the land's
// shape in it (hillshade from open elevation data, forests, glaciers, sand,
// seas named in italics), the country itself clear and everything around it
// softly veiled. No roads, no clutter. Everything here is free and keyless:
//   OpenFreeMap vector tiles (OpenMapTiles schema) and fonts
//   AWS Open Data terrain tiles (Terrarium), shaded on the phone

export const PAPER = "#f4efe8";
const PLUM = "#2b0b2e";
export const PINK = "#FA51A2";

/** The world with the country cut out of it: laid over the neighbours to quieten them. */
export function veil(shape: Polygon | MultiPolygon): GeoJSON.Feature<Polygon> {
  const outers = shape.type === "Polygon" ? [shape.coordinates[0]] : shape.coordinates.map((p) => p[0]);
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-180, -85],
          [180, -85],
          [180, 85],
          [-180, 85],
          [-180, -85],
        ],
        ...outers,
      ],
    },
  };
}

export function terrainStyle(shape: Polygon | MultiPolygon, places: GeoJSON.FeatureCollection): StyleSpecification {
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' },
      // Coarser elevation tiles (512 for 256-pixel tiles): a whole country in a handful of tiles.
      dem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 512,
        maxzoom: 11,
        attribution: '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank">Terrain Tiles</a>',
      },
      veil: { type: "geojson", data: veil(shape) },
      country: { type: "geojson", data: { type: "Feature", properties: {}, geometry: shape } },
      places: { type: "geojson", data: places },
    },
    layers: [
      { id: "paper", type: "background", paint: { "background-color": PAPER } },
      // Nature, in soft paper tones
      { id: "wood", type: "fill", source: "omt", "source-layer": "landcover", filter: ["in", ["get", "class"], ["literal", ["wood", "forest"]]], paint: { "fill-color": "#dfe6d2", "fill-opacity": 0.75 } },
      { id: "grass", type: "fill", source: "omt", "source-layer": "landcover", filter: ["in", ["get", "class"], ["literal", ["grass", "farmland"]]], paint: { "fill-color": "#eaecdc", "fill-opacity": 0.45 } },
      { id: "sand", type: "fill", source: "omt", "source-layer": "landcover", filter: ["==", ["get", "class"], "sand"], paint: { "fill-color": "#f2e6cd", "fill-opacity": 0.8 } },
      { id: "wet", type: "fill", source: "omt", "source-layer": "landcover", filter: ["==", ["get", "class"], "wetland"], paint: { "fill-color": "#dfe8e2", "fill-opacity": 0.7 } },
      { id: "parks", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": "#dbe4cc", "fill-opacity": 0.35 } },
      // The land's shape: mountains and valleys
      {
        id: "relief",
        type: "hillshade",
        source: "dem",
        paint: {
          "hillshade-exaggeration": 0.5,
          "hillshade-shadow-color": "#7a6470",
          "hillshade-highlight-color": "#fffdf9",
          "hillshade-accent-color": "#a58f99",
          "hillshade-illumination-direction": 315,
        },
      },
      // The land that isn't the country, quietened (the sea stays the sea)
      { id: "veil", type: "fill", source: "veil", paint: { "fill-color": PAPER, "fill-opacity": 0.62 } },
      { id: "ice", type: "fill", source: "omt", "source-layer": "landcover", filter: ["==", ["get", "class"], "ice"], paint: { "fill-color": "#ffffff", "fill-opacity": 0.7 } },
      { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": "#c6dbe2" } },
      { id: "rivers", type: "line", source: "omt", "source-layer": "waterway", minzoom: 6, filter: ["==", ["get", "class"], "river"], paint: { "line-color": "#cbdadf", "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 10, 1.6] } },
      { id: "borders", type: "line", source: "omt", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#c7b8be", "line-width": 0.7 } },
      { id: "outline", type: "line", source: "country", paint: { "line-color": PLUM, "line-opacity": 0.32, "line-width": 1.1 } },
      // A few names, for bearings: seas in italics, the main cities in small capitals
      {
        id: "seas",
        type: "symbol",
        source: "omt",
        "source-layer": "water_name",
        filter: ["==", ["get", "class"], "sea"],
        layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]], "text-font": ["Noto Sans Italic"], "text-size": 11, "text-letter-spacing": 0.08, "text-max-width": 8 },
        paint: { "text-color": "#93aab2", "text-halo-color": "rgba(203,218,223,0.6)", "text-halo-width": 1 },
      },
      {
        id: "cities",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        filter: ["all", ["==", ["get", "class"], "city"], ["<=", ["get", "rank"], 3]],
        layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 9.5, "text-transform": "uppercase", "text-letter-spacing": 0.18 },
        paint: { "text-color": "#a3949a", "text-halo-color": PAPER, "text-halo-width": 1.2 },
      },
      // Your places: a small pink mark with a soft halo, and the name in italics.
      // Marks and names are one symbol, so names step aside from other marks (or hide).
      {
        id: "visit",
        type: "symbol",
        source: "places",
        layout: {
          "icon-image": "visit-dot",
          "icon-allow-overlap": true,
          "icon-size": 0.5,
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Italic"],
          "text-size": 12.5,
          "text-variable-anchor": ["left", "right", "top", "bottom"],
          "text-radial-offset": 0.95,
          "text-justify": "auto",
          "text-optional": true,
        },
        paint: { "text-color": PLUM, "text-halo-color": PAPER, "text-halo-width": 1.6 },
      },
    ],
  };
}
