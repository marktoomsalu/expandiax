import type { Metadata } from "next";
import QRCode from "qrcode";
import { Story } from "@/components/home2/Story";
import { MobileStory } from "@/components/home2/MobileStory";
import { FriendsMap } from "@/components/home2/FriendsMap";
import { FinalCTA, PartnersBand, PillNav } from "@/components/home2/Sections";

// The new homepage, privately, for a look before it replaces expandiax.com.
export const metadata: Metadata = {
  title: { absolute: "ExpandiaX - Your world, remembered." },
  robots: { index: false, follow: false },
};

export default async function NewHome() {
  // A code a computer visitor can scan with their phone: /get sends it to the right store.
  const qr = await QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } });
  return (
    <div className="bg-[#12041a]">
      <PillNav />
      {/* Phones get their own simple column; computers the pinned-phone story. */}
      <MobileStory />
      <Story />
      <FriendsMap />
      <PartnersBand />
      <FinalCTA qr={qr} />
    </div>
  );
}
