"use client";

import { useState } from "react";
import { CountryTerrainMap } from "@/components/CountryTerrainMap";
import { SAMPLE_ITALY } from "@/lib/countryMapSample";

// Design preview: the new country map, and the Story picture it makes from
// whatever is on screen (move the map and it changes). Example places.
export function CountryMapPreview() {
  const [story, setStory] = useState<string | null>(null);
  return (
    <div className="min-h-screen bg-[#fbf5f0] px-4 pb-20 pt-8 text-[#2b0b2e]">
      <div className="mx-auto max-w-md">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FA51A2]">Preview · example places</p>
        <h1 className="mt-2 font-serif text-3xl">The new country map</h1>
        <p className="mt-2 text-sm text-[#2b0b2e]/60">Under &ldquo;Places in this country&rdquo;. Two fingers move and zoom it; tapping a place opens that place.</p>

        <CountryTerrainMap className="mt-6" mapClassName="h-72" code="IT" name="Italy" places={SAMPLE_ITALY.map((p) => ({ ...p, href: "#shared" }))} onStory={setStory} />

        <h2 id="shared" className="mt-12 font-serif text-2xl">What Share makes</h2>
        <p className="mt-1 text-sm text-[#2b0b2e]/60">A Story picture of the map as it is on screen. Zoom into a region and it shares that.</p>
        {story ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story} alt="The Story picture" className="mt-5 w-full rounded-3xl shadow-xl" />
        ) : (
          <div className="mt-5 flex aspect-[9/16] w-full items-center justify-center rounded-3xl bg-white/60 text-sm text-[#2b0b2e]/50">Making it…</div>
        )}
      </div>
    </div>
  );
}
