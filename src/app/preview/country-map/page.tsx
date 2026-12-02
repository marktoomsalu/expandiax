import type { Metadata } from "next";
import { CountryMapPreview } from "./CountryMapPreview";

export const metadata: Metadata = { title: "Country map preview", robots: { index: false, follow: false } };

export default function Page() {
  return <CountryMapPreview />;
}
