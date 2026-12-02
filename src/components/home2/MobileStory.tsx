"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { Phone } from "./Phone";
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
    <section className="relative overflow-hidden px-5 py-16">
      <div aria-hidden className="absolute inset-x-0 top-[30%] h-[70%]" style={{ background: `radial-gradient(50% 45% at 50% 55%, ${glow}40 0%, transparent 70%)` }} />
      <div className="relative">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#ffd1e8]/75">{eyebrow}</p>
        <h2 className="mt-3 font-serif text-[2.1rem] leading-[1.04]">
          {title} <span className={grad}>{accent}</span>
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
    <div className="bg-[#12041a] text-white md:hidden">
      {/* Opening */}
      <section className="relative overflow-hidden px-5 pb-16 pt-24">
        <div aria-hidden className="absolute inset-x-0 top-[45%] h-[55%] bg-[radial-gradient(50%_45%_at_50%_55%,rgba(250,81,162,0.25)_0%,transparent_70%)]" />
        <div className="relative">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#ffd1e8]/75">The experience network</p>
          <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.0] tracking-tight">
            Everything you&rsquo;ve lived, <span className={grad}>found in seconds.</span>
          </h1>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-white/75">
            Your trips, concerts, festivals and matches come back from your photos as memories on your own world map, with the people who lived them too.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <StoreBadges height={46} />
            <Link href="/start" className="text-sm font-medium text-white/80 underline-offset-4 active:text-white">
              or use it here &rarr;
            </Link>
          </div>

          <div ref={scanBox.ref} className="mt-12">
            <Phone className={phone}>
              <DiscoverScreen shown={shown} done={p >= 1} countRef={count} onAgain={again} lite />
            </Phone>
          </div>
        </div>
      </section>

      <Part eyebrow="Your memories" title="Every moment you were there," accent="kept beautifully." glow="#FA51A2">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          Keep every concert, festival, match and trip with the venue, the date, your photos and videos and the song that stuck. A year later it comes back
          as One to remember.
        </p>
        <div className="mt-10">
          <Phone className={phone}>
            <LiveCountry />
          </Phone>
        </div>
      </Part>

      <Part eyebrow="Friends map" title="See the world" accent="through your friends." glow="#8b5cf6">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          A living map of everywhere the people you know have been. Tap a country and see who&rsquo;s been before you go. Met someone new? Hold your
          phones together with World Connect and see every country you share.
        </p>
        <div className="mt-10">
          <Phone className={phone}>
            <LiveFriends />
          </Phone>
        </div>
        <LiveConnect />
        <a href="#friends-map" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#ffd1e8]">
          Try the map yourself <ArrowDown size={15} aria-hidden />
        </a>
      </Part>

      <Part eyebrow="Your people" title="Meet the people who&rsquo;ve lived it," accent="and find where to go next." glow="#FB7822">
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/75">
          Find travellers who&rsquo;ve been where you&rsquo;re going and people who were at the same concert as you, with stays, things to do and flight
          prices for wherever&rsquo;s next.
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
