import type { MapPlace } from "@/lib/countryMap";

// Example places for the design preview only (/preview/country-map). In the
// app, the places and photos are the person's own.
const U = (id: string) => `https://images.unsplash.com/${id}?ixlib=rb-4.1.0&w=320&h=320&fit=crop&q=70&auto=format`;
export const SAMPLE_ITALY: MapPlace[] = [
  { name: "Rome", lat: 41.9, lng: 12.5, trips: 2, from: "2019-04-12", photo: null },
  { name: "Venice", lat: 45.44, lng: 12.33, trips: 1, from: "2021-09-03", photo: null },
  { name: "Vernazza", lat: 44.135, lng: 9.68, trips: 1, from: "2023-07-02", photo: U("photo-1499678329028-101435549a4e") },
  { name: "Florence", lat: 43.77, lng: 11.25, trips: 1, from: "2023-07-05", photo: null },
  { name: "Siena", lat: 43.32, lng: 11.33, trips: 1, from: "2023-07-08", photo: U("photo-1518098268026-4e89f1a2cd8e") },
  { name: "Amalfi", lat: 40.63, lng: 14.6, trips: 1, from: "2024-05-20", photo: "/site/photos/GR.jpg" },
  { name: "Naples", lat: 40.85, lng: 14.27, trips: 1, from: "2024-05-22", photo: null },
  { name: "Dobbiaco", lat: 46.735, lng: 12.222, trips: 2, from: "2026-01-10", photo: U("photo-1501785888041-af3ef285b470"), lived: true },
  { name: "Funes", lat: 46.64, lng: 11.7, trips: 2, from: "2026-02-14", photo: "/site/photos/CH.jpg", lived: true },
];
export const SAMPLE_SUMMARY = "9 places · 6 trips · 2019 – 2026";
