// The questions people ask search engines and AI assistants, answered plainly
// (published in /llms.txt).
// Only what's released: Discover my world is iPhone-only for now.

import { PHOTO_CAP, VIDEO_CAP } from "@/lib/plan";
import { TOTAL_COUNTRIES } from "@/lib/countries";
import { company } from "@/lib/company";
import type { Faq } from "@/lib/seo";

export const FAQS: Faq[] = [
  {
    q: "Is there an app that finds my past trips from my photos?",
    a: "Yes. ExpandiaX on iPhone has Discover my world: it reads when and where your photos were taken, on the phone, and in seconds finds the countries you've been to, your trips, and the concerts and matches you went to. You choose what to keep. No photos are uploaded to do this.",
  },
  {
    q: "How can I see all the countries I've visited on a map?",
    a: `Add your countries in ExpandiaX (or let Discover my world find them on iPhone) and they light up on your world map and globe, with how many countries it is out of ${TOTAL_COUNTRIES} and how much of the world you've seen.`,
  },
  {
    q: "How do I keep track of the concerts and festivals I've been to?",
    a: "Log them as events in ExpandiaX: concerts, festivals, matches and other big days, each with its date, venue, setlist and your own photos and videos. On iPhone, Discover my world can find them from your photos for you.",
  },
  {
    q: "Is ExpandiaX free?",
    a: `Yes, ExpandiaX is free for everyone, with no paid plans. The only limit is fair use of storage: up to ${PHOTO_CAP} photos and ${VIDEO_CAP} videos per trip or event.`,
  },
  {
    q: "Does ExpandiaX upload my whole photo library?",
    a: "No. Finding your trips happens on your phone, from when and where each photo was taken. Only the photos and videos you choose to add to a trip or event are uploaded.",
  },
  {
    q: "Can I see where my friends have been?",
    a: "Yes. Follow your friends and ExpandiaX shows every country they've been to on one map, with how many of them have been to each, and their trips and events in your feed.",
  },
  {
    q: "What is the experience network?",
    a: "ExpandiaX connects people through what they have lived: the countries, trips, concerts, festivals and matches you and your friends have experienced. You can see who has been where, meet people who were at the same concert, hold your phones together with World Connect to see the countries you share, and ask someone who has really been before you go.",
  },
  {
    q: "Is ExpandiaX on Android?",
    a: "Yes, ExpandiaX is on Google Play and the App Store, and in any web browser at expandiax.com. Discover my world, finding trips from your photos, is on iPhone for now.",
  },
  {
    q: "How is ExpandiaX different from Polarsteps?",
    a: "Polarsteps is built to track and share a trip while you're on it. ExpandiaX is built for everything you've already lived: it finds past trips, concerts and matches from your photos, keeps them on one world map, and shows where your friends have been.",
  },
  {
    q: "Who makes ExpandiaX, and where is my data kept?",
    a: `ExpandiaX is made by ${company.legalName} in Tallinn, Estonia. Your data is stored in the EU (${company.dataRegion ?? "Europe"}), and each country and trip can be public or only for you.`,
  },
];
