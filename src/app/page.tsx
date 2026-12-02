import QRCode from "qrcode";
import { Story } from "@/components/home2/Story";
import { MobileStory } from "@/components/home2/MobileStory";
import { FriendsMap } from "@/components/home2/FriendsMap";
import { FinalCTA, PartnersBand, PillNav } from "@/components/home2/Sections";
import { appJsonLd, jsonLd } from "@/lib/seo";

// The homepage, for people not signed in on the web (signed in: middleware
// sends "/" to /feed; the app's first open skips it). It brings its own nav
// and footer, so SiteNav and SiteChrome stay out of the way here.
export default async function HomePage() {
  // A code a computer visitor can scan with their phone: /get sends it to the right store.
  const qr = await QRCode.toString("https://expandiax.com/get", { type: "svg", margin: 0, color: { dark: "#2b0b2e", light: "#ffffff" } });
  return (
    <div className="bg-[#12041a]">
      {/* The app, for search engines and AI assistants (lib/seo). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(appJsonLd())} />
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
