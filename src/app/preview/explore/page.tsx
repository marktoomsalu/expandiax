import type { Metadata } from "next";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { loadExplore } from "@/lib/exploreData";
import { ExplorePage } from "@/components/home2/ExplorePage";

export const metadata: Metadata = { title: "Explore (preview)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Preview: the Explore page for signed-out visitors, in the homepage's look.
export default async function ExplorePreview() {
  const [qr, data] = await Promise.all([
    QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } }),
    loadExplore(createClient(), null, null),
  ]);
  return <ExplorePage trending={data.trending} places={data.places} qr={qr} />;
}
