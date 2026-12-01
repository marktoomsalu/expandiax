import type { Metadata } from "next";
import { Hero } from "@/components/home2/Hero";
import { TapYourWorld } from "@/components/home2/TapYourWorld";
import { PhoneShowcase } from "@/components/home2/PhoneShowcase";
import { ColorCards, FinalCTA, PillNav, ThreeSteps } from "@/components/home2/Sections";

// The new homepage, privately, for a look before it replaces expandiax.com.
export const metadata: Metadata = {
  title: { absolute: "ExpandiaX - Your world, remembered." },
  robots: { index: false, follow: false },
};

export default function NewHome() {
  return (
    <div className="bg-[#12041a]">
      <PillNav />
      <Hero />
      <TapYourWorld />
      <PhoneShowcase />
      <ColorCards />
      <ThreeSteps />
      <FinalCTA />
    </div>
  );
}
