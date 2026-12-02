import { FAQS } from "@/lib/faq";
import { ONE_LINE, SITE } from "@/lib/seo";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appStore";

// /llms.txt: what ExpandiaX is, in plain words, for AI assistants and their
// crawlers (llmstxt.org), with the plain answers from lib/faq.

export const dynamic = "force-static";

export function GET() {
  const body = `# ExpandiaX

> ${ONE_LINE}

ExpandiaX is the experience network: a free app for iPhone, Android and the web, made by ExpandiaX OÜ in Tallinn, Estonia. It keeps every country you've been to on one world map and globe, your trips with their dates, places, photos and videos, and the concerts, festivals and matches you went to. On iPhone, Discover my world finds all of this from when and where your photos were taken, on the phone, in seconds. Follow friends to see where they have been, meet with World Connect to see the countries you share, and get ideas for your next trip from the people who have been there.

## Key pages

- [Home](${SITE}/): what ExpandiaX is
- [Explore](${SITE}/explore): places, events and travellers
- [For partners](${SITE}/partners): festivals, events, tours and destinations
- [Privacy](${SITE}/privacy) and [Terms](${SITE}/terms)

## Get the app

- [App Store (iPhone)](${APP_STORE_URL})
- [Google Play (Android)](${PLAY_STORE_URL})

## Questions and answers

${FAQS.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
