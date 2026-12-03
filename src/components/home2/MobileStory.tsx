"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { Phone } from "./Phone";
import { Socials } from "./Socials";
import { FriendsScreen } from "./FriendsScreen";
import { CountryScreen } from "./CountryScreen";
import { WorldConnect } from "./WorldConnect";
import { loadLand } from "./world";
import { DiscoverScreen, FOUND, useSaveData, useScan } from "./Story";

/** True once the element has come near the screen; `on` while it's actually on it. */
function useInView<T extends HTMLElement>(margin = "300px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin });
    const b = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.35 });
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, [margin]);
  return { ref, near, on };
}

/** A recording of the app: nothing loads until it's close, and it only plays while seen. */
function AppVideo({ name, label }: { name: string; label: string }) {
  const { ref, near, on } = useInView<HTMLDivElement>();
  const video = useRef<HTMLVideoElement>(null);
  const lite = useSaveData();
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (on && !lite) v.play().catch(() => {});
    else v.pause();
  }, [on, lite]);
  return (
    <div ref={ref} className="absolute inset-0 bg-[#2b0b2e] pt-[11cqw]">
      {near && (
        <video
          ref={video}
          src={lite ? undefined : `/site/${name}.mp4`}
          poster={`/site/${name}.jpg`}
          muted
          playsInline
          loop
          autoPlay={!lite}
          preload="metadata"
          className="h-full w-full object-cover object-top"
          aria-label={label}
        />
      )}
    </div>
  );
}

function LiveCountry() {
  const { ref, near, on } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0">
      {near && <CountryScreen on={on} />}
    </div>
  );
}

function LiveConnect() {
  const { ref, on } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="mx-auto mt-8 max-w-[320px]">
      <WorldConnect on={on} />
    </div>
  );
}

function LiveFriends() {
  const { ref, near, on } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0">
      {near && <FriendsScreen on={on} />}
    </div>
  );
}

const phone = "mx-auto w-[66vw] max-w-[270px] [container-type:inline-size]";
const grad = "bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text italic text-transparent";

function Part({ eyebrow, title, accent, children, glow }: { eyebrow: string; title: string; accent: string; children: React.ReactNode; glow: string }) {
  return (
    <section data-slide className="relative overflow-hidden px-5 py-16">
      <div aria-hidden className="absolute inset-x-0 top-[30%] h-[70%]" style={{ background: `radial-gradient(50% 45% at 50% 55%, ${glow}40 0%, transparent 70%)` }} />
      <div className="relative">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#ffd1e8]/75">{eyebrow}</p>
        <h2 className="mt-3 font-serif text-[clamp(1.4rem,6.3vw,2.1rem)] leading-[1.08]">
          {title}
          <br />
          <span className={grad}>{accent}</span>
        </h2>
        {children}
      </div>
    </section>
  );
}

/**
 * The phone version of the story: one column, top to bottom. No pinned
 * stage, nothing on top of anything, and nothing loads before it's needed.
 */
export function MobileStory() {
  // The world map data several screens use: fetch and prepare it while the
  // phone is idle after opening, so it never lands in the middle of a scroll.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => loadLand().catch(() => {});
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 2500 });
    else setTimeout(go, 1200);
  }, []);
  const scanBox = useInView<HTMLDivElement>("0px");
  const { p, again, count } = useScan(scanBox.on || scanBox.near);
  const shown = FOUND.filter((f) => p >= f.at);

  return (
    <div className="bg-[#361739] text-white md:hidden">
      {/* Opening */}
      <section data-slide className="relative overflow-hidden px-5 pb-16 pt-24">
        <div aria-hidden className="absolute inset-x-0 top-[45%] h-[55%] bg-[radial-gradient(50%_45%_at_50%_55%,rgba(250,81,162,0.25)_0%,transparent_70%)]" />
        <div className="relative">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#ffd1e8]/75">A new way to remember</p>
          <h1 className="mt-3 font-serif text-[clamp(1.55rem,7.2vw,2.2rem)] leading-[1.08] tracking-tight">
            Your memories deserve
            <br />
            more than a camera roll.
            <br />
            <span className={grad}>Rediscover them in seconds.</span>
          </h1>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-white/75">
            Automatically discover your past trips, concerts, festivals and other experiences from your photos. Build your personal world map, explore where
            your friends have been and find inspiration for your next adventures.
          </p>
          <div className="mt-6">
            <StoreBadges height={46} />
            <Link href="/start" className="mt-4 inline-flex text-sm font-semibold text-white/85 underline-offset-4 active:text-white">
              Explore the web app &rarr;
            </Link>
            <p className="mt-1.5 text-xs text-white/50">Free to explore. No ads. No subscriptions.</p>
            <Socials className="-ml-2 mt-3" size={18} />
          </div>

          <div ref={scanBox.ref} className="mt-12">
            <Phone className={phone}>
              <DiscoverScreen shown={shown} done={p >= 1} countRef={count} onAgain={again} lite />
            </Phone>
          </div>
        </div>
      </section>

      <Part eyebrow="Your memories" title="Every experience" accent="has a story worth keeping." glow="#FA51A2">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          Remember more than just where you&rsquo;ve been. Keep the places, people, music and little details that made each experience yours, beautifully
          organised and ready to revisit at any time.
        </p>
        <div className="mt-10">
          <Phone className={phone}>
            <LiveCountry />
          </Phone>
        </div>
      </Part>

      <Part eyebrow="The experience network" title="The best travel guides might" accent="already be your friends." glow="#8b5cf6">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          See where your friends have travelled, discover their favourite places and ask for recommendations from people you trust. Met someone new? Use
          World Connect to instantly discover which parts of the world you&rsquo;ve both explored.
        </p>
        <div className="mt-10">
          <Phone className={phone}>
            <LiveFriends />
          </Phone>
        </div>
        <LiveConnect />
        <a href="#friends-map" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#ffd1e8]">
          Explore the friends map <ArrowDown size={15} aria-hidden />
        </a>
      </Part>

      <Part eyebrow="Get inspired" title="Your next favourite memory" accent="hasn’t happened yet." glow="#FB7822">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          Get inspired by other people&rsquo;s experiences. Discover new destinations and events, connect with people who share your interests and find
          stays, flights and things to do for your next adventure.
        </p>
        <div className="mt-10">
          <Phone className={phone}>
            <AppVideo name="feed" label="Your feed in the ExpandiaX app" />
          </Phone>
        </div>
      </Part>
    </div>
  );
}
