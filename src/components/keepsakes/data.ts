"use client";

import { createContext, useContext } from "react";
import type { TerrainPlace } from "@/components/CountryTerrainMap";
import { COUNTRY_MAPS, COUNTRY_PHOTO, EVENTS, FRIEND, HOME, JULY, MAGNETS, NAME, POSTCARDS, WORLD } from "./sample";

/** Everything the keepsakes are made from: someone's own memories (or the example's). */
export type KeepsakesData = {
  name: string;
  world: string[];
  home: string | null;
  /** A small photo of theirs per country (thumbnail URLs). */
  countryPhoto: Record<string, string>;
  /** Their places in the countries with the most of them. */
  countryMaps: Record<string, { name: string; places: TerrainPlace[] }>;
  events: { kind: string; title: string; venue: string; city: string; date: string; seat: string; line: string; rating: number; tone: "pink" | "orange" | "plum" | "blush" }[];
  calendar: { month: string; year: number; firstWeekday: number; days: number; photo: string | null; caption: string; memories: { day: number; text: string; year: number }[] };
  postcards: { place: string; country: string; date: string; photo: string; note: string; to: string; colors: string[] }[];
  friend: { name: string; codes: string[] } | null;
  magnets: { code: string; year: number }[];
  /** Keepsakes shown with the example's memories (not enough of theirs yet). */
  examples: string[];
  /** True when this is someone's own world. */
  own: boolean;
};

export const SAMPLE_DATA: KeepsakesData = {
  name: NAME,
  world: WORLD,
  home: HOME,
  countryPhoto: COUNTRY_PHOTO,
  countryMaps: COUNTRY_MAPS,
  events: EVENTS.map((e) => ({ ...e })),
  calendar: { month: "July", year: 2027, firstWeekday: 3, days: 31, photo: JULY.photo, caption: "Vernazza · July 2023", memories: JULY.memories },
  postcards: POSTCARDS.map((p) => ({ ...p })),
  friend: FRIEND,
  magnets: MAGNETS,
  examples: [],
  own: false,
};

export const KeepsakesContext = createContext<KeepsakesData>(SAMPLE_DATA);
export const useKeeps = () => useContext(KeepsakesContext);
