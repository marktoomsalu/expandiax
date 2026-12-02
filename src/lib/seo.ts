// What search engines and AI assistants (ChatGPT, Claude, Perplexity, Gemini)
// read about ExpandiaX: one sentence, said the same way everywhere, and the
// schema.org descriptions the pages carry. Only what's released belongs here
// (see the release-together rule): nothing the stores don't have yet.

import { company } from "@/lib/company";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appStore";

export const SITE = "https://expandiax.com";

/** The one line, everywhere. */
export const ONE_LINE =
  "ExpandiaX is the experience network: it finds the trips, concerts, festivals and matches in your photos, keeps them as memories on your own world map, and connects you with the people who have been there too.";

export const SOCIAL = ["https://www.instagram.com/expandiax.app", "https://www.tiktok.com/@expandiax", APP_STORE_URL, PLAY_STORE_URL];

/** The company, and the website, for every page. */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE}/#organization`,
        name: "ExpandiaX",
        legalName: company.legalName,
        url: SITE,
        logo: `${SITE}/icon-512.png`,
        email: company.supportEmail,
        address: { "@type": "PostalAddress", addressLocality: "Tallinn", addressCountry: "EE" },
        sameAs: SOCIAL,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE}/#website`,
        url: SITE,
        name: "ExpandiaX",
        description: ONE_LINE,
        publisher: { "@id": `${SITE}/#organization` },
      },
    ],
  };
}

/** The app itself (home page). */
export function appJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    "@id": `${SITE}/#app`,
    name: "ExpandiaX",
    description: ONE_LINE,
    url: SITE,
    applicationCategory: "TravelApplication",
    operatingSystem: "iOS, Android",
    installUrl: [APP_STORE_URL, PLAY_STORE_URL],
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    publisher: { "@id": `${SITE}/#organization` },
    featureList: [
      "Finds past trips, concerts, festivals and matches from when and where your photos were taken, on the phone (iPhone)",
      "World map and globe of every country you have been to, with how much of the world that is",
      "Trips and events with photos, videos, dates and the places you went",
      "Concerts, festivals and matches, with venues and setlists",
      "One to remember: a memory from this day, every day",
      "See where your friends have been, on one map",
      "World Connect: hold your phone close to a friend's to see the countries you share and follow each other",
      "Ideas for your next trip from your network, with stays, things to do and flight prices",
      "Free, with no ads and no paid plans",
    ],
  };
}

export type Faq = { q: string; a: string };


export function faqJsonLd(faqs: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** A <script type="application/ld+json"> body: JSON with "<" escaped so it can never close the tag. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
