import type { Metadata } from "next";
import QRCode from "qrcode";
import { FaqSection } from "@/components/home2/FaqSection";
import { FinalCTA, PartnersBand, PillNav } from "@/components/home2/Sections";

export const metadata: Metadata = { title: "FAQ on the homepage (preview)", robots: { index: false, follow: false } };

// Preview: the end of the homepage with the questions between partners and the download part.
export default async function FaqPreview() {
  const qr = await QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } });
  return (
    <div className="bg-[#fbf5f0] pt-24">
      <PillNav />
      <PartnersBand />
      <FaqSection />
      <FinalCTA qr={qr} />
    </div>
  );
}
