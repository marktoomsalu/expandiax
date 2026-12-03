import Image from "next/image";
import Link from "next/link";
import { Lock } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { StockImage } from "@/components/StockImage";
import { countryByCode } from "@/lib/countries";
import { stockPhotoFor } from "@/lib/stockPhotos";
import type { PopularPlace, Trending } from "@/lib/explore";
import { ExploreBand } from "./ExploreBand";
import { FinalCTA, PillNav } from "./Sections";
import { WorldConnect } from "./WorldConnect";

const grad = "bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text italic text-transparent";
const rail = "no-scrollbar -mx-4 mt-5 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1";

/**
 * Explore for signed-out visitors, in the homepage's look: what's inside,
 * with real artists and places but never real members (example people only).
 */
export function ExplorePage({ trending, places, qr }: { trending: Trending[]; places: PopularPlace[]; qr: string }) {
  return (
    <div className="bg-[#361739] text-white">
      <PillNav />

      {/* Opening: the words, and two worlds meeting */}
      <section className="relative overflow-hidden px-5 pb-14 pt-28 md:pb-20 md:pt-36">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(55%_60%_at_75%_40%,#5e2a63_0%,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#ffd1e8]/75">Explore</p>
            <h1 className="mt-3 font-serif text-[clamp(2.2rem,9vw,3.6rem)] leading-[1.04] md:text-[4rem]">
              Where your world
              <br />
              <span className={grad}>meets theirs.</span>
            </h1>
            <p className="mt-5 max-w-lg leading-relaxed text-white/75 md:text-lg">
              Find the people who were in the same crowd, whose travels overlap yours, and what&rsquo;s happening near you. Free with an account.
            </p>
            <div className="mt-7">
              <StoreBadges height={48} />
              <Link href="/start" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 underline-offset-4 hover:text-white hover:underline">
                Explore the web app &rarr;
              </Link>
              <p className="mt-2 text-xs text-white/50">
                Already a member?{" "}
                <Link href="/sign-in?next=/explore" className="font-semibold text-white/80 hover:text-white">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
          <WorldConnect on className="mx-auto w-full max-w-[22rem]" />
        </div>
      </section>

      {/* What's inside */}
      <ExploreBand bare />

      {/* Real artists and places, from what members have saved */}
      {trending.length > 0 && (
        <section className="px-4 pt-16 md:pt-20" aria-labelledby="tr-h">
          <div className="mx-auto max-w-6xl">
            <h2 id="tr-h" className="font-serif text-[1.8rem] leading-tight md:text-[2.2rem]">
              Trending <span className={grad}>right now</span>
            </h2>
            <p className="mt-1 text-sm text-white/55">The artists and events people are saving.</p>
            <div className={rail}>
              {trending.slice(0, 10).map((t) => (
                <Link key={t.key} href={`/explore/live/${t.slug}`} className="group relative aspect-square w-40 shrink-0 snap-start overflow-hidden rounded-[22px] bg-white/[0.06] ring-1 ring-white/10 md:w-48">
                  {t.image ? (
                    <Image src={t.image} alt="" fill sizes="192px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <span className="absolute inset-0 bg-gradient-to-br from-[#FA51A2] to-[#FB7822]" />
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
                  <span className="absolute inset-x-0 bottom-0 p-3">
                    <span className="block truncate font-serif text-lg leading-tight">{t.name}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {places.length > 0 && (
        <section className="px-4 pt-14" aria-labelledby="pp-h">
          <div className="mx-auto max-w-6xl">
            <h2 id="pp-h" className="font-serif text-[1.8rem] leading-tight md:text-[2.2rem]">
              Popular <span className={grad}>places</span>
            </h2>
            <p className="mt-1 text-sm text-white/55">Where people have been the most.</p>
            <div className={rail}>
              {places.slice(0, 10).map((p) => {
                const c = countryByCode(p.code);
                const photo = stockPhotoFor(p.code, "explore");
                if (!c) return null;
                return (
                  <Link key={p.code} href={`/explore/country/${p.code.toLowerCase()}`} className="group relative aspect-[4/5] w-36 shrink-0 snap-start overflow-hidden rounded-[22px] bg-white/[0.06] ring-1 ring-white/10 md:w-44">
                    {photo && <StockImage photo={photo} aspect="4:5" sizes="176px" className="transition-transform duration-500 group-hover:scale-105" />}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" aria-hidden />
                    <span className="absolute inset-x-0 bottom-0 p-3">
                      <span className="block truncate font-serif text-lg leading-tight">
                        {c.flag} {c.name}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Privacy, plainly */}
      <section className="px-4 pt-14">
        <p className="mx-auto flex max-w-xl items-start gap-3 rounded-[22px] bg-white/[0.05] p-5 text-sm leading-relaxed text-white/65 ring-1 ring-white/10">
          <Lock size={15} className="mt-0.5 shrink-0 text-[#FA51A2]" aria-hidden />
          <span>You only see what other members have chosen to make public, and they only see what you make public. Anything you keep private stays yours alone.</span>
        </p>
      </section>

      <FinalCTA qr={qr} />
    </div>
  );
}
