import type { Metadata } from "next";
import QRCode from "qrcode";
import { Story } from "@/components/home2/Story";
import { MobileStory } from "@/components/home2/MobileStory";
import { FriendsMap } from "@/components/home2/FriendsMap";
import { FinalCTA, PartnersBand, PillNav } from "@/components/home2/Sections";
import { FaqSection } from "@/components/home2/FaqSection";
import { SlideCue } from "@/components/home2/SlideCue";
import { appJsonLd, jsonLd } from "@/lib/seo";

const PREVIEW = { url: "https://expandiax.com/link-preview.jpg", width: 1200, height: 630, alt: "ExpandiaX: Your world, remembered." };
const TITLE = "ExpandiaX - Your world, remembered.";
const DESCRIPTION = "Everything you've lived, found in seconds: your trips, concerts, festivals and matches, on your own world map, with the people who lived them too.";

// The link preview for expandiax.com itself (Messenger, WhatsApp, iMessage…).
export const metadata: Metadata = {
  alternates: { canonical: "https://expandiax.com" },
  openGraph: { siteName: "ExpandiaX", type: "website", url: "https://expandiax.com", title: TITLE, description: DESCRIPTION, images: [PREVIEW] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [PREVIEW.url] },
};

// The homepage, for people not signed in on the web (signed in: middleware
// sends "/" to /feed; the app's first open skips it). It brings its own nav
// and footer, so SiteNav and SiteChrome stay out of the way here.
export default async function HomePage() {
  // A code a computer visitor can scan with their phone: /get sends it to the right store.
  const qr = await QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } });
  return (
    <div className="bg-[#361739]">
      {/* The app, for search engines and AI assistants (lib/seo). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(appJsonLd())} />
      <PillNav />
      {/* Phones get their own simple column; computers the pinned-phone story. */}
      <MobileStory />
      <Story />
      <FriendsMap />
      <PartnersBand />
      <FaqSection />
      <FinalCTA qr={qr} />
      {/* The arrow at the bottom, through the whole story: on to the next part. */}
      <SlideCue />
    </div>
  );
}
