import type { Metadata } from "next";
import QRCode from "qrcode";
import { FriendsMap } from "@/components/home2/FriendsMap";
import { ExploreBand } from "@/components/home2/ExploreBand";
import { FinalCTA, PartnersBand, PillNav } from "@/components/home2/Sections";

export const metadata: Metadata = { title: "Explore on the homepage (preview)", robots: { index: false, follow: false } };

// Preview: the end of the homepage with Explore after the friends map.
export default async function ExplorePreview() {
  const qr = await QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } });
  return (
    <div className="bg-[#361739] pt-20">
      <PillNav />
      <FriendsMap />
      <ExploreBand />
      <PartnersBand />
      <FinalCTA qr={qr} />
    </div>
  );
}
