import type { Metadata } from "next";
import { FamilyLinkScreen, HereNowScreen, PostcardScreen, PostStopScreen, TripSoFarScreen } from "@/components/live/LiveDesigns";
import { LIVE_PHOTOS } from "@/components/live/livePhotos";

const LIVE_CREDITS = Object.values(LIVE_PHOTOS).map((p) => ({ author: p.author, url: p.url }));

export const metadata: Metadata = { title: "Live trip (design preview)", robots: { index: false, follow: false } };

const SCREENS = [
  {
    Screen: HereNowScreen,
    title: "1. It knows where you are",
    note: "Open the app during a trip: the place comes from today's photos (no tracking in the background). It knows the trip goes on: you came from Bologna, it's day 3. Tap “the next day” to see a new stop in a new country add itself.",
  },
  {
    Screen: PostStopScreen,
    title: "2. Post a stop in one tap",
    note: "Today's best photos are already picked from the ones taken there; tap to change. One line if you like. Choose who sees it: the family link, your followers, or both.",
  },
  {
    Screen: TripSoFarScreen,
    title: "3. Your trip so far",
    note: "Like a finished run: the route drawn on a map, the stops with their photos, the numbers. The next stop is waiting and adds itself when you get there. One tap sends the family link to the WhatsApp group.",
  },
  {
    Screen: FamilyLinkScreen,
    title: "4. What family see (no app)",
    note: "One link for the whole trip, always showing where you are now. Family send love with one tap (you see who), and can get every new stop by WhatsApp or email. No app, no account.",
  },
  {
    Screen: PostcardScreen,
    title: "5. The live postcard",
    note: "Each stop as a postcard for Stories or a group: the photo, the route so far, the numbers. When the trip ends, it's already a memory in your world, every stop and photo in place.",
  },
];

// Design preview: a trip in progress, posted stop by stop, and followed by family without the app. Interactive.
export default function LiveTripPreview() {
  return (
    <div className="min-h-screen bg-[#f4eee9] px-6 py-12 text-ink">
      <div className="mx-auto max-w-[1900px]">
        <p className="eyebrow">Design preview · not in the app yet · try tapping</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl">Live trip</h1>
        <p className="mt-3 max-w-2xl text-muted">Share your trip as it happens: each stop from the day&rsquo;s photos in one tap, and one link that family follow without the app.</p>
        <div className="mt-10 flex flex-wrap gap-8">
          {SCREENS.map(({ Screen, title, note }) => (
            <figure key={title} className="w-[360px]">
              <div className="relative h-[740px] overflow-hidden rounded-[44px] border-[10px] border-[#1b1220] bg-surface shadow-2xl">
                <div className="no-scrollbar h-full overflow-y-auto">
                  <Screen />
                </div>
              </div>
              <figcaption className="mt-4 px-1">
                <p className="font-serif text-xl">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{note}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-12 text-xs text-muted">
          Photos from Unsplash:{" "}
          {LIVE_CREDITS.map((c, i) => (
            <span key={c.url}>
              {i > 0 && ", "}
              <a href={`${c.url}?utm_source=expandiax&utm_medium=referral`} className="underline" target="_blank" rel="noopener noreferrer">
                {c.author}
              </a>
            </span>
          ))}
          .
        </p>
      </div>
    </div>
  );
}
