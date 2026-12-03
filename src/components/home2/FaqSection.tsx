import { Plus } from "lucide-react";
import { faqJsonLd, jsonLd, type Faq } from "@/lib/seo";

// The questions a new visitor has before they start, answered plainly.
// Only what's released: Discover my world is iPhone-only for now.
export const HOME_FAQS: Faq[] = [
  {
    q: "Do I need to add all my trips manually?",
    a: "No. On iPhone, Discover my world looks at when and where your photos were taken, right on your phone, and finds the countries, trips, concerts and matches in them in seconds. You keep what you want and remove the rest. On Android and on the web you add them yourself, in a few taps each.",
  },
  {
    q: "Are my photos uploaded to find my trips?",
    a: "No. Finding your memories happens on your phone, from each photo's date and place. Only the photos and videos you choose to add to a trip or event are uploaded.",
  },
  {
    q: "How long does it take to get started?",
    a: "About a minute on iPhone. Sign in with Apple or Google, let Discover my world look through your photos, and your world map is ready with everything it found.",
  },
  {
    q: "What can I keep in ExpandiaX?",
    a: "The countries you've been to and your trips there, and the concerts, festivals, matches, races and other big days you went to, each with your photos, videos and your own words.",
  },
  {
    q: "Who can see my memories?",
    a: "You decide for every trip and event: everyone, only friends (people you follow who follow you back), or only you.",
  },
  {
    q: "How do I see where my friends have been?",
    a: "Follow them. Every country they've been to shows on one map, with how many of them have been to each, so you know who to ask before you go.",
  },
  {
    q: "Is ExpandiaX free?",
    a: "Yes. No ads and no subscriptions. It's on the App Store and Google Play, and works in any browser at expandiax.com.",
  },
];

/** Questions and answers, each opening in place; also given to search engines as FAQ data. */
export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 bg-[#fbf5f0] px-4 pb-20 text-[#2b0b2e] md:pb-28" aria-labelledby="faq-h">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqJsonLd(HOME_FAQS))} />
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#FA51A2]">Questions</p>
          <h2 id="faq-h" className="mt-3 font-serif text-[2.1rem] leading-[1.06] md:text-[2.6rem]">
            Good to know
            <br />
            <span className="italic text-[#FA51A2]">before you start.</span>
          </h2>
        </div>
        <ul className="divide-y divide-[#2b0b2e]/10 border-y border-[#2b0b2e]/10">
          {HOME_FAQS.map((f, i) => (
            <li key={f.q}>
              <details className="group" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-serif text-lg leading-snug md:text-xl [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Plus size={18} className="shrink-0 text-[#FA51A2] transition-transform duration-300 group-open:rotate-45" aria-hidden />
                </summary>
                <p className="-mt-1 pb-5 pr-8 leading-relaxed text-[#2b0b2e]/70">{f.a}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
