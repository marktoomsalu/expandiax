import type { Metadata } from "next";
import { CountryMapCard } from "@/components/CountryMapCard";
import { SAMPLE_ITALY, SAMPLE_SUMMARY } from "@/lib/countryMapSample";

export const metadata: Metadata = { title: "Country map preview", robots: { index: false, follow: false } };

const LOOKS = [
  ["night", "Night"],
  ["postcard", "Postcard"],
  ["photo", "Photo"],
] as const;

// Design preview: the new country map and its Story pictures, with example places.
export default function CountryMapPreview() {
  return (
    <div className="min-h-screen bg-[#fbf5f0] px-4 pb-20 pt-8 text-[#2b0b2e]">
      <div className="mx-auto max-w-md">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FA51A2]">Preview · example places</p>
        <h1 className="mt-2 font-serif text-3xl">The new country map</h1>
        <p className="mt-2 text-sm text-[#2b0b2e]/60">On a country page, under &ldquo;Places in this country&rdquo;. Tap a photo or a dot. In the app, the pins are your own photos.</p>

        <CountryMapCard
          className="mt-6"
          code="IT"
          name="Italy"
          flag="🇮🇹"
          places={SAMPLE_ITALY}
          summary={SAMPLE_SUMMARY}
          share={
            <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#2b0b2e]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                <circle cx="12" cy="12" r="4.25" />
              </svg>
              Share my Italy
            </span>
          }
        />

        <h2 className="mt-12 font-serif text-2xl">What gets shared</h2>
        <p className="mt-1 text-sm text-[#2b0b2e]/60">A Story picture (1080 × 1920). Which look should it be, or should people choose?</p>
        <div className="mt-5 grid grid-cols-1 gap-6">
          {LOOKS.map(([look, label]) => (
            <figure key={look}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/story/country-map/preview?look=${look}`} alt={`${label} look`} className="w-full rounded-3xl shadow-xl" loading="lazy" />
              <figcaption className="mt-2 text-center text-sm font-semibold">{label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
