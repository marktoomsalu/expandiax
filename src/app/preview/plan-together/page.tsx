import type { Metadata } from "next";
import { DecideScreen, EventTogetherScreen, InviteScreen, TogetherTripScreen } from "@/components/plans/TogetherDesigns";

export const metadata: Metadata = { title: "Plan together (design preview)", robots: { index: false, follow: false } };

const SCREENS = [
  {
    Screen: TogetherTripScreen,
    title: "Your next trip, together",
    note: "The photo drifts slowly, the people planning sit right on it. Ideas, Map and Day by day slide between each other. Tap ♥ on an idea (the most-loved rise to the top), add an idea, open Map to watch the route draw itself, drag the days into order. Suggestions are big, swipeable cards inside the page, with a one-tap Add.",
  },
  {
    Screen: InviteScreen,
    title: "Invite friends",
    note: "Pick friends (the ones who've been there or want to go come first), their faces fly up into “who's planning”. Or send a link: anyone can ask to join and you say yes.",
  },
  {
    Screen: DecideScreen,
    title: "Decide together",
    note: "Anyone can ask the group a question: where to stay, which day for the boat. Votes fill in live. Below: what everyone added, voted for or moved, and a group chat for the trip.",
  },
  {
    Screen: EventTogetherScreen,
    title: "An event, together",
    note: "Going with friends: who has a ticket (a tick pops on), where to meet before, and a chat for the group.",
  },
];

// Design preview: planning together, with motion. Interactive.
export default function PlanTogetherPreview() {
  return (
    <div className="min-h-screen bg-[#f4eee9] px-6 py-12 text-ink">
      <div className="mx-auto max-w-[1600px]">
        <p className="eyebrow">Design preview · not in the app yet · try tapping</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl">Plan it together</h1>
        <p className="mt-3 max-w-2xl text-muted">Planning that feels like the start of the trip: invite friends, share ideas, decide together, and watch the days take shape.</p>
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
