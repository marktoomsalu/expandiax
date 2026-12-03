import type { Metadata } from "next";
import { ChooseScreen, EventPlanScreen, EventWhichScreen, TripWhereScreen } from "@/components/plans/Designs2";

export const metadata: Metadata = { title: "Planning (design preview)", robots: { index: false, follow: false } };

const SCREENS = [
  {
    Screen: ChooseScreen,
    title: "What are you planning?",
    note: "From “Plan” in the + menu: a trip or an event. Both kinds sit together under Coming up, soonest first.",
  },
  {
    Screen: TripWhereScreen,
    title: "A trip: anywhere on Google Maps",
    note: "Search any place Google Maps knows: a country, a city, an island, a national park, a hotel. Add several stops. The trip belongs to the country (or countries) of those places, so it still lights up your map afterwards.",
  },
  {
    Screen: EventWhichScreen,
    title: "An event: from the listings or your own",
    note: "Search what's on sale (Ticketmaster, Fienta, Skiddle, SeatGeek). Not there? Add it yourself, with the venue picked from Google Maps.",
  },
  {
    Screen: EventPlanScreen,
    title: "An event you're planning",
    note: "The event page becomes your plan: tickets, getting there (opens Google Maps directions), where to stay if you're coming from elsewhere, places to eat near the venue from Google Maps, who's going, good to know and talk.",
  },
];

// Design preview: planning a trip or an event, with Google Maps search.
export default function PlanningPreview() {
  return (
    <div className="min-h-screen bg-[#f4eee9] px-6 py-12 text-ink">
      <div className="mx-auto max-w-[1600px]">
        <p className="eyebrow">Design preview · not in the app yet</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl">Plan a trip or an event</h1>
        <p className="mt-3 max-w-2xl text-muted">One place to plan what&rsquo;s next, with every place on Google Maps to choose from.</p>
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
      </div>
    </div>
  );
}
