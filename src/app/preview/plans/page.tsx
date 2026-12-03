import type { Metadata } from "next";
import { GoogleImportScreen, PlannedTripScreen, UpcomingEventScreen, WelcomeHomeScreen } from "@/components/plans/Designs";

export const metadata: Metadata = { title: "Before you go (design preview)", robots: { index: false, follow: false } };

const SCREENS = [
  {
    Screen: UpcomingEventScreen,
    title: "Upcoming event page",
    note: "Tap “I'm going” on any upcoming event. See which friends are going, say you're up for company if you're going alone, talk with everyone going, and find the practical details: doors, bags, water bottles, getting there. The organiser (a partner) fills these in; until then, people who went last time can add tips.",
  },
  {
    Screen: PlannedTripScreen,
    title: "A trip you're planning",
    note: "Add Greece with your dates before you go. You get your own list of places (added by you, from Google Maps, or from a friend's tip), what friends who've been loved, suggestions, and events happening while you're there.",
  },
  {
    Screen: GoogleImportScreen,
    title: "Bring your Google Maps places",
    note: "Pick which of your Google Maps lists come along; only the places in that country are added. How it connects: see the note below.",
  },
  {
    Screen: WelcomeHomeScreen,
    title: "Welcome home",
    note: "The day after the trip ends (or the morning after the concert), one notification: your photos from those days are waiting. The upcoming trip quietly becomes a memory.",
  },
];

// Design preview: what planning ahead could look like in the app.
export default function PlansPreview() {
  return (
    <div className="min-h-screen bg-[#f4eee9] px-6 py-12 text-ink">
      <div className="mx-auto max-w-[1600px]">
        <p className="eyebrow">Design preview · not in the app yet</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl">Before you go</h1>
        <p className="mt-3 max-w-2xl text-muted">Upcoming events and trips, so ExpandiaX is useful before, during and after, and every plan turns into a memory.</p>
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

        <section className="mt-16 max-w-3xl border-t border-line pt-8">
          <h2 className="font-serif text-2xl">How Google Maps would connect</h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
            <li>
              <b className="text-ink">Google has no regular API for saved places.</b> The official way is Google&rsquo;s Data Portability API (for people in the EU/EEA, which suits ExpandiaX): with the person&rsquo;s permission it hands over their Starred places and their saved lists.
            </li>
            <li>
              <b className="text-ink">It needs Google&rsquo;s approval first:</b> app verification, a demo video, a privacy policy section, and for Starred places (a &ldquo;restricted&rdquo; permission) a yearly security assessment. Realistically weeks to a few months, so not in time for this build.
            </li>
            <li>
              <b className="text-ink">What could ship sooner:</b> the trip list itself (add places by search, from a friend&rsquo;s tip, or share a place from Google Maps straight into ExpandiaX with the Share sheet the app already has). The one-tap import follows once Google approves.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
