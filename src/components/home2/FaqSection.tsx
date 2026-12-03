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

/** Questions and answers: one long row each, the answer opening under it on a tap. Also given to search engines as FAQ data. */
export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 bg-[#fbf5f0] px-4 pb-20 text-[#2b0b2e] md:pb-28" aria-labelledby="faq-h">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqJsonLd(HOME_FAQS))} />
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#FA51A2]">Good to know</p>
          <h2 id="faq-h" className="mt-3 font-serif text-[2.1rem] leading-[1.06] md:text-[2.8rem]">
            Frequently asked <span className="italic text-[#FA51A2]">questions</span>
          </h2>
        </div>
        <ul className="mt-9 space-y-3 md:mt-12">
          {HOME_FAQS.map((f) => (
            <li key={f.q}>
              <details className="group rounded-[22px] bg-white shadow-[0_1px_0_rgba(43,11,46,0.04)] ring-1 ring-[#2b0b2e]/[0.07] transition-shadow duration-300 open:shadow-[0_18px_40px_-22px_rgba(250,81,162,0.45)] open:ring-[#FA51A2]/35">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 px-5 py-4 md:px-8 md:py-6 [&::-webkit-details-marker]:hidden">
                  <span className="text-[1.02rem] font-medium leading-snug md:text-[1.25rem]">{f.q}</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FA51A2]/10 text-[#FA51A2] transition duration-300 group-open:rotate-45 group-open:bg-gradient-to-br group-open:from-[#FA51A2] group-open:to-[#FB7822] group-open:text-white md:h-10 md:w-10">
                    <Plus size={18} aria-hidden />
                  </span>
                </summary>
                <p className="faq-a max-w-3xl px-5 pb-5 leading-relaxed text-[#2b0b2e]/70 md:px-8 md:pb-7 md:text-[1.05rem]">{f.a}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
      <style>{`details[open] .faq-a{animation:faqIn .35s ease-out}@keyframes faqIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}`}</style>
    </section>
  );
}
