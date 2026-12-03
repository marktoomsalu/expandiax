"use client";

import Image from "next/image";
import { Flame, Globe2, MapPin, Sparkles, Ticket, Users } from "lucide-react";
import { countryByCode } from "@/lib/countries";
import { FRIENDS, FriendFace } from "./FriendsMap";

// What's inside Explore, on the homepage itself: example people (the demo's
// AI-made faces) and made-up artists, never real members.

const [MIA, LEO, ANNA, JONAS, SARA, KAI] = FRIENDS;

function Faces({ people, size = 30 }: { people: typeof FRIENDS; size?: number }) {
  return (
    <span className="flex">
      {people.map((f, i) => (
        <FriendFace key={f.name} f={f} size={size} ring="#2b0b2e" className={i ? "-ml-2" : ""} />
      ))}
    </span>
  );
}

function Card({ icon: Icon, title, body, children }: { icon: typeof Users; title: string; body: string; children: React.ReactNode }) {
  return (
    <li className="flex w-[78vw] max-w-[20rem] shrink-0 snap-start flex-col overflow-hidden rounded-[26px] bg-white/[0.06] ring-1 ring-white/10 md:w-auto md:max-w-none">
      <div className="flex h-36 items-center justify-center px-5">{children}</div>
      <div className="px-5 pb-5">
        <p className="flex items-center gap-2 font-serif text-xl">
          <Icon size={17} className="text-[#FA51A2]" aria-hidden /> {title}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-white/60">{body}</p>
      </div>
    </li>
  );
}

const TRENDING = [
  { name: "Velvet Coast", emoji: "🎵", bg: "linear-gradient(160deg,#FA51A2,#FB7822)" },
  { name: "Riverside", emoji: "🎷", bg: "linear-gradient(160deg,#8b5cf6,#FA51A2)" },
  { name: "Summer Tide", emoji: "🎪", bg: "linear-gradient(160deg,#FB7822,#f5b32b)" },
];

/** The six cards; with `bare`, only the cards (the Explore page brings its own heading). */
export function ExploreBand({ bare = false }: { bare?: boolean }) {
  return (
    <section id="explore" className={bare ? "px-4 text-white" : "scroll-mt-16 bg-[#361739] px-4 py-16 text-white md:py-20"} aria-labelledby={bare ? undefined : "ex-h"} aria-label={bare ? "What's inside Explore" : undefined}>
      <div className="mx-auto max-w-6xl">
        {!bare && (
        <div className="grid gap-x-12 md:grid-cols-[auto_1fr] md:items-end">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#ffd1e8]/75">Explore</p>
            <h2 id="ex-h" className="mt-3 font-serif text-[2.1rem] leading-[1.06] md:whitespace-nowrap md:text-[2.6rem]">
              Where your world
              <br />
              <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text italic text-transparent">meets theirs.</span>
            </h2>
          </div>
          <p className="mt-3 max-w-lg leading-relaxed text-white/65 md:mt-0 md:pb-1">
            Find the people who were in the same crowd, whose travels overlap yours, and what&rsquo;s happening near you.
          </p>
        </div>
        )}

        <ul className="no-scrollbar -mx-4 mt-8 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          <Card icon={Users} title="Your travel twin" body="The member whose map and memories overlap yours the most, and why.">
            <div className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-[#2b0b2e] shadow-lg">
              <FriendFace f={MIA} size={46} ring="#FA51A2" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FA51A2]">Your travel twin</p>
                <p className="font-serif text-lg leading-tight">{MIA.name}</p>
                <p className="truncate text-xs text-[#2b0b2e]/60">9 countries in common</p>
              </div>
            </div>
          </Card>

          <Card icon={Ticket} title="Who was there" body="Open any concert, festival or match and see who else was in the crowd.">
            <div className="flex w-full items-center gap-3 rounded-2xl bg-white/[0.08] p-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-2xl" style={{ background: TRENDING[0].bg }} aria-hidden>
                🎵
              </span>
              <div className="min-w-0">
                <p className="font-serif text-lg leading-tight">Velvet Coast</p>
                <p className="truncate text-xs text-white/55">Live at Harbour Arena · Aug 2025</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <Faces people={[SARA, LEO, ANNA, KAI]} size={22} />
                  <span className="text-xs text-white/70">+38 were there</span>
                </div>
              </div>
            </div>
          </Card>

          <Card icon={Sparkles} title="Happening near you" body="Concerts, sport and shows in your city for the next three months.">
            <div className="grid w-full grid-cols-2 gap-2">
              {[
                ["Live concert", "Fri · 20:00", "linear-gradient(135deg,#FA51A2,#FB7822)"],
                ["Home match", "Sat · 18:30", "linear-gradient(135deg,#8b5cf6,#4a1450)"],
              ].map(([t, when, bg]) => (
                <div key={t} className="overflow-hidden rounded-xl bg-white/[0.08]">
                  <div className="h-12" style={{ background: bg }} />
                  <div className="px-2.5 py-1.5">
                    <p className="text-xs font-semibold">{t}</p>
                    <p className="text-[11px] text-white/55">{when}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card icon={MapPin} title="Who's been where you're going" body="Friends and travellers who've been there before you, so you know who to ask.">
            <div className="flex flex-col items-center gap-2.5">
              <Faces people={[MIA, LEO, ANNA, JONAS]} size={40} />
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">🇯🇵 4 have been to Japan</span>
            </div>
          </Card>

          <Card icon={Flame} title="Trending memories" body="The artists and events everyone is saving right now.">
            <div className="flex gap-2">
              {TRENDING.map((t) => (
                <span key={t.name} className="relative flex h-24 w-[4.6rem] items-center justify-center overflow-hidden rounded-xl text-2xl" style={{ background: t.bg }}>
                  <span aria-hidden>{t.emoji}</span>
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/40 px-1 py-0.5 text-center text-[10px] text-white">{t.name}</span>
                </span>
              ))}
            </div>
          </Card>

          <Card icon={Globe2} title="Popular places" body="The countries people visit most, and the memories they've shared from each.">
            <div className="flex gap-2">
              {["IS", "PE", "TH"].map((code) => (
                <span key={code} className="relative h-24 w-[4.6rem] overflow-hidden rounded-xl bg-white/10">
                  <Image src={`/site/photos/${code}.jpg`} alt="" fill sizes="80px" className="object-cover" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/40 px-1 py-0.5 text-center text-[10px] text-white">
                    {countryByCode(code)?.flag} {countryByCode(code)?.name}
                  </span>
                </span>
              ))}
            </div>
          </Card>
        </ul>
      </div>
    </section>
  );
}
