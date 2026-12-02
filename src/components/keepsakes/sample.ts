import { SAMPLE_CODES, SAMPLE_HOME } from "@/components/home2/world";
import type { TerrainPlace } from "@/components/CountryTerrainMap";

// Example memories for the Keepsakes design preview (/preview/keepsakes).
// In the app, all of this is the person's own: their countries, photos,
// trips, events and friends.

export const WORLD = SAMPLE_CODES; // 23 countries
export const HOME = SAMPLE_HOME;
export const NAME = "Maya";

/** A photo of theirs from each country that has one. */
export const COUNTRY_PHOTO: Record<string, string> = Object.fromEntries(
  ["IS", "PE", "TH", "MA", "NZ", "GR", "AR", "CA", "CL", "MX", "TZ", "VN"].map((c) => [c, `/site/photos/${c}.jpg`])
);

const U = (id: string, w = 900) => `https://images.unsplash.com/${id}?ixlib=rb-4.1.0&w=${w}&q=72&auto=format&fit=crop`;
export const ITALY_PHOTOS = {
  vernazza: U("photo-1499678329028-101435549a4e"),
  braies: U("photo-1501785888041-af3ef285b470"),
  tuscany: U("photo-1518098268026-4e89f1a2cd8e"),
};

export const COUNTRY_MAPS: Record<string, { name: string; places: TerrainPlace[] }> = {
  IT: {
    name: "Italy",
    places: [
      { name: "Dobbiaco", lat: 46.735, lng: 12.222 },
      { name: "Venice", lat: 45.44, lng: 12.33 },
      { name: "Vernazza", lat: 44.135, lng: 9.68 },
      { name: "Florence", lat: 43.77, lng: 11.25 },
      { name: "Siena", lat: 43.32, lng: 11.33 },
      { name: "Rome", lat: 41.9, lng: 12.5 },
      { name: "Amalfi", lat: 40.63, lng: 14.6 },
    ],
  },
  IS: {
    name: "Iceland",
    places: [
      { name: "Reykjavík", lat: 64.146, lng: -21.94 },
      { name: "Vík", lat: 63.418, lng: -19.006 },
      { name: "Jökulsárlón", lat: 64.048, lng: -16.18 },
      { name: "Akureyri", lat: 65.683, lng: -18.11 },
      { name: "Húsavík", lat: 66.044, lng: -17.338 },
    ],
  },
};

/** Concerts, festivals and matches (made-up names; never real artists). */
export const EVENTS = [
  { kind: "Concert", title: "The Northern Lights", venue: "Song Festival Grounds", city: "Tallinn", date: "12 · 07 · 2025", seat: "Front row", line: "“Northern Skies”, sung back by everyone", rating: 5, tone: "pink" },
  { kind: "Festival", title: "Summer Static", venue: "Arena di Verona", city: "Verona", date: "14 · 07 · 2023", seat: "Day two", line: "“Glass Coast” at sunset", rating: 5, tone: "orange" },
  { kind: "Match", title: "Finland  2 – 1  Estonia", venue: "Olympic Stadium", city: "Helsinki", date: "31 · 07 · 2025", seat: "Block C, row 12", line: "The winner in the 89th minute", rating: 4, tone: "plum" },
  { kind: "Concert", title: "Luna Vale", venue: "Harbour Arena", city: "Oslo", date: "26 · 04 · 2025", seat: "Balcony", line: "“Paper Moons”, acoustic", rating: 5, tone: "blush" },
] as const;

/** One year ago, two years ago…: the calendar's July. */
export const JULY = {
  photo: ITALY_PHOTOS.vernazza,
  memories: [
    { day: 2, text: "Vernazza", year: 2023 },
    { day: 12, text: "The Northern Lights", year: 2025 },
    { day: 14, text: "Summer Static", year: 2023 },
    { day: 31, text: "Olympic Stadium", year: 2025 },
  ],
};

/** Postcards from past trips, with their own words from the memory. */
export const POSTCARDS = [
  { place: "Vernazza", country: "Italy", date: "02 JUL 2023", photo: ITALY_PHOTOS.vernazza, note: "The water was so clear we jumped in twice before breakfast.", to: "Mia", colors: ["#009246", "#ffffff", "#ce2b37"] },
  { place: "Vík", country: "Iceland", date: "18 JUN 2023", photo: "/site/photos/IS.jpg", note: "Black sand, white waves, and not one cloud all day.", to: "Leo", colors: ["#02529c", "#ffffff", "#dc1e35"] },
  { place: "Cusco", country: "Peru", date: "09 MAR 2022", photo: "/site/photos/PE.jpg", note: "Out of breath at every staircase and loving every one.", to: "Anna", colors: ["#d91023", "#ffffff", "#d91023"] },
];

export const FRIEND = { name: "Mia", codes: ["JP", "KR", "TH", "VN", "ID", "AU", "US", "FR", "IT", "ES", "PT"] };

/** The pocket atlas: a magnet per country, with the year you first went. */
export const MAGNETS = [
  { code: "IS", year: 2023 },
  { code: "IT", year: 2019 },
  { code: "PE", year: 2022 },
  { code: "JP", year: 2024 },
  { code: "GR", year: 2024 },
  { code: "NZ", year: 2025 },
  { code: "MA", year: 2021 },
  { code: "PT", year: 2020 },
  { code: "TH", year: 2024 },
];
