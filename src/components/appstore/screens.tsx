import Image from "next/image";
import { HOME_RGB, rgb, visitedColor } from "@/lib/mapColors";
import { ArrowLeft, ArrowUp, BarChart3, CalendarDays, Clock, Globe2, MapPin, Plus, Ticket, Users, X } from "lucide-react";
import { ReactionIcon } from "@/components/chat/Reactions";
import { FeedMemoryCard } from "@/components/FeedMemoryCard";
import { ThenCard, type ThenMemory } from "@/components/ThenCard";
import { LikeButton } from "@/components/LikeButton";
import { WorldMap } from "@/components/WorldMap";
import { StatCard } from "@/components/StatCard";
import { RatingStars } from "@/components/Rating";
import { EVENT_TYPES, eventTypeMeta } from "@/lib/events";
import { flagGradientColors } from "@/lib/flagColors";
import { cn } from "@/lib/utils";
import { BoardingPass } from "@/components/explore/BoardingPass";
import { TOTAL_COUNTRIES } from "@/lib/countries";

// Sample content for the App Store screenshots. Photos are free-licence
// Unsplash images via picsum.photos (already an allowed next/image host);
// no real people's likeness, artists, songs or event brands — those would
// need permission to appear in store marketing.
const photo = (id: number, w = 1200, h = 1500) => `https://picsum.photos/id/${id}/${w}/${h}`;
const NO_ID = "00000000-0000-0000-0000-000000000000";

const EMMA = { username: "emma", display_name: "Emma Laine", avatar_url: photo(64, 160, 160) };

export function FeedScreen() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-7 md:pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Home</p>
          <h1 className="mt-2 text-3xl md:text-4xl">
            Good evening, <span className="text-accent">Maria</span>
          </h1>
        </div>
        <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line">
          <Image src={photo(1011, 160, 160)} alt="" width={40} height={40} className="h-full w-full object-cover" />
        </span>
      </div>

      <div className="card mt-5 hidden flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:flex">
        <p className="font-serif text-lg">What&rsquo;s worth remembering?</p>
        <div className="flex gap-2">
          <span className="btn-ghost !px-3.5 !py-2 text-sm">
            <Globe2 size={15} /> A place
          </span>
          <span className="btn-accent !px-3.5 !py-2 text-sm">
            <Ticket size={15} /> An event
          </span>
        </div>
      </div>

      <h2 className="mt-6 text-sm font-medium text-muted">New</h2>
      <div className="card mt-4 overflow-hidden">
        <FeedMemoryCard
          href="#"
          kind="country"
          eventType={null}
          flag="🇬🇷"
          countryName="Greece"
          title="Zakynthos"
          subtitle={null}
          body="Bluest water we have ever seen."
          dateLabel="June 2025"
          location="Navagio Beach"
          track={null}
          media={[
            { id: "s1", url: photo(323), type: "image", alt: "" },
            { id: "s2", url: photo(49), type: "image", alt: "" },
            { id: "s3", url: photo(211), type: "image", alt: "" },
          ]}
          gradient={flagGradientColors("GR")}
          priority
          actor={EMMA}
          // A shared trip (collab post): one post, both of them.
          together={[{ username: "lukas", display_name: "Lukas", avatar_url: photo(91, 160, 160) }]}
          actionLabel="shared a trip"
          when="2h"
          actions={<LikeButton kind="country" targetId={NO_ID} initialLiked />}
        />
      </div>
    </div>
  );
}

const VISITED = [
  "EE", "FI", "SE", "NO", "DK", "LV", "LT", "PL", "DE", "NL", "BE", "FR", "ES", "PT", "IT", "GR", "AT", "CZ", "HU",
  "HR", "GB", "IE", "IS", "CH", "US", "CA", "MX", "JP", "TH", "VN", "ID", "AU", "KE", "MA", "EG", "TR", "AE", "IN",
];

export function WorldScreen() {
  return (
    <div className="mx-auto max-w-shell px-5 pt-7 md:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">My World</p>
          <h1 className="mt-2 text-3xl md:text-4xl">{VISITED.length} of {TOTAL_COUNTRIES} countries.</h1>
        </div>
        <p className="text-sm text-muted">
          Most recent: <span className="text-accent">🇳🇴 Norway</span>
        </p>
        <div className="hidden items-center gap-3 md:flex">
          <span className="btn-ghost !py-2 text-sm">
            <BarChart3 size={16} /> Stats
          </span>
          <span className="btn-accent">
            <Plus size={17} /> Add country
          </span>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-card border border-line bg-surface p-1.5">
        <WorldMap visitedCodes={VISITED} visitCounts={{ FI: 4, SE: 3, DE: 3, IT: 2, ES: 2, GR: 2 }} homeCode="EE" interactive={false} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-2 pb-1 pt-3 text-xs text-muted">
          <span className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: visitedColor(1) }} /> Visited
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: rgb(HOME_RGB) }} /> Home
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:mt-8 md:gap-4 lg:grid-cols-4">
        <StatCard label="Countries" value={VISITED.length} detail={`of ${TOTAL_COUNTRIES} recognised countries`} className="hidden md:block" />
        <StatCard label="World explored" value="19%" detail="and counting" className="!px-4 !py-5 md:!px-5 md:!py-6" />
        <StatCard label="Continents" value="6/6" detail="have your footprints" className="!px-4 !py-5 md:!px-5 md:!py-6" />
        <StatCard label="Photos kept" value={214} detail="memories you’ve kept" className="hidden md:block" />
      </div>
    </div>
  );
}

export function EventScreen() {
  const meta = eventTypeMeta("concert");
  const TypeIcon = meta.icon;
  return (
    <div>
      <div className="relative flex min-h-[52vh] items-end overflow-hidden bg-[#14110d]">
        <Image src={photo(158, 1200, 1400)} alt="" fill priority sizes="100vw" className="object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" aria-hidden />
        <div className="relative mx-auto w-full max-w-shell px-5 pb-8 pt-28 text-white md:pb-10">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
            <TypeIcon size={12} aria-hidden /> {meta.label} · 12 Jul 2025
          </p>
          <h1 className="mt-2 max-w-3xl text-5xl leading-[1.05] md:text-7xl">The Northern Lights</h1>
          <p className="mt-3 font-serif text-xl italic text-white/85">Front row, with the whole crew</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} aria-hidden /> Song Festival Grounds, Tallinn
            </span>
            <RatingStars value={10} tone="light" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-5 py-7 md:py-10">
        <blockquote className="border-l-2 border-accent pl-5 font-serif text-xl italic leading-relaxed md:text-2xl">
          &ldquo;Forty thousand people singing the last chorus back at the band. I&rsquo;ll never forget it.&rdquo;
        </blockquote>
        <div className="card mt-6 px-4 py-3.5">
          <p className="eyebrow flex items-center gap-1.5">
            <TypeIcon size={12} aria-hidden /> {meta.highlightLabel}
          </p>
          <p className="mt-1.5 font-serif text-lg">Summer Static</p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[195, 407].map((id) => (
            <div key={id} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line">
              <Image src={photo(id, 600, 450)} alt="" fill sizes="180px" className="object-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PORTUGAL: ThenMemory = {
  id: "sample",
  href: "#",
  eyebrow: "1 year ago today",
  kind: "country",
  eventType: null,
  flag: "🇵🇹",
  title: "Portugal",
  dateLabel: "September 2025 · 2 trips",
  place: null,
  words: "Pastéis de nata at 8am, every single day. No regrets.",
  photos: [419, 369, 164, 211, 392, 1015, 49].map((id) => ({ id: String(id), url: photo(id, 1200, 900), focalX: null, focalY: null })),
  fallbackImage: null,
  gradient: flagGradientColors("PT"),
};

export function ThenScreen() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-7 md:pt-10">
      <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted">
        <Clock size={14} aria-hidden /> Then
      </h2>
      <ThenCard m={PORTUGAL} />

      <h2 className="mt-8 flex items-center gap-1.5 text-sm font-medium text-muted">
        <Users size={14} aria-hidden /> Together
      </h2>
      <ul className="mt-4 space-y-3">
        <li className="card flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm">
              You and <span className="font-medium">Jonas</span> were both at
            </p>
            <p className="truncate font-serif text-lg">The Northern Lights</p>
          </div>
          <span className="btn-ghost shrink-0 !py-2 text-xs">Your version</span>
        </li>
        <li className="card flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm">
              <span className="font-medium">Emma</span> was at
            </p>
            <p className="truncate font-serif text-lg">Riverside Jazz Festival</p>
            <p className="mt-0.5 text-xs text-muted">Were you there too?</p>
          </div>
          <span className="btn-accent shrink-0 !py-2 text-xs">I was there</span>
        </li>
      </ul>

    </div>
  );
}

export function CreateScreen() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-7 md:pt-10">
      <p className="eyebrow">New entry</p>
      <h1 className="mt-2 text-3xl md:text-4xl">A moment worth keeping.</h1>

      <section className="mt-6">
        <p className="eyebrow mb-3">Photos &amp; videos</p>
        <ul className="grid grid-cols-3 gap-2.5">
          {[158, 195, 407].map((id) => (
            <li key={id} className="relative aspect-square overflow-hidden rounded-lg border border-line bg-raised">
              <Image src={photo(id, 400, 400)} alt="" fill sizes="110px" className="object-cover" />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 space-y-5">
        <div>
          <span className="mb-1.5 block text-sm font-medium">Type of event</span>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((t, i) => {
              const Icon = t.icon;
              const on = t.value === "concert";
              return (
                <span
                  key={t.value}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm",
                    i >= 3 && "hidden md:flex",
                    on ? "border-accent bg-accent-soft text-accent" : "border-line text-muted"
                  )}
                >
                  <Icon size={14} /> {t.label}
                </span>
              );
            })}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Artist or band *</span>
          <span className="field block">The Northern Lights</span>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Country *</span>
          <span className="field flex items-center justify-between">
            <span>🇪🇪 Estonia</span>
            <span className="text-xs text-accent">Change</span>
          </span>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Date *</span>
          <span className="field flex items-center justify-between">
            <span>12 July 2025</span>
            <CalendarDays size={16} className="text-muted" />
          </span>
        </div>
      </section>
    </div>
  );
}


/**
 * Chat, as it looks in the app: the chat open over the feed, a friend's
 * tips about a place she's been, a country turned into a link, reactions.
 */
export function ChatScreen() {
  const link = "font-medium underline decoration-dotted decoration-1 underline-offset-[3px]";
  return (
    <>
      <div className="absolute inset-0" aria-hidden>
        <FeedScreen />
      </div>
      <div className="fixed inset-0 z-[60] bg-black/40 md:bg-black/20" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 top-[22%] z-[61] flex flex-col overflow-hidden rounded-t-[28px] bg-canvas shadow-2xl md:inset-x-auto md:bottom-8 md:right-8 md:top-auto md:h-[760px] md:w-[440px] md:rounded-[28px]">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <ArrowLeft size={20} className="text-ink" />
          <span className="relative h-9 w-9 overflow-hidden rounded-full">
            <Image src={EMMA.avatar_url} alt="" fill sizes="36px" className="object-cover" />
          </span>
          <span className="flex-1">
            <span className="block font-medium leading-tight">Emma Laine</span>
            <span className="block text-xs text-muted">Friends</span>
          </span>
          <X size={20} className="text-muted" />
        </div>
        <div className="flex-1 space-y-1 overflow-hidden px-4 py-3 text-[15px] leading-snug">
          <p className="pb-2 text-center text-[11px] text-muted">Today</p>
          <div className="flex flex-col items-end">
            <div className="max-w-[80%] rounded-[20px] rounded-br-md px-3.5 py-2 text-white" style={{ background: "linear-gradient(135deg, #fa51a2, #fb7822)" }}>
              Off to <span className={cn(link, "decoration-white/70")}>Portugal</span> in May! You were there last spring, any must-dos? 😊
            </div>
            <span className="mx-2 -mt-1.5 flex items-center gap-0.5 rounded-full bg-surface px-1 py-0.5 shadow-sm ring-1 ring-line">
              <ReactionIcon kind="dreamy" size={18} />
            </span>
          </div>
          <div className="flex flex-col items-start pt-2">
            <div className="max-w-[80%] rounded-[20px] rounded-bl-md bg-surface px-3.5 py-2 ring-1 ring-line">
              Yes!! Take tram 28 early in the morning, and go to Sintra on a weekday ☀️
            </div>
          </div>
          <div className="flex flex-col items-start pt-1">
            <div className="max-w-[80%] rounded-[20px] rounded-bl-md bg-surface px-3.5 py-2 ring-1 ring-line">
              And the custard tarts in Belém. Trust me 🤤
            </div>
            <span className="mx-2 -mt-1.5 flex items-center gap-0.5 rounded-full bg-surface px-1 py-0.5 shadow-sm ring-1 ring-accent/50">
              <ReactionIcon kind="love" size={18} />
            </span>
          </div>
          <div className="flex flex-col items-end pt-2">
            <div className="max-w-[80%] rounded-[20px] rounded-br-md px-3.5 py-2 text-white" style={{ background: "linear-gradient(135deg, #fa51a2, #fb7822)" }}>
              Saving all of this 🙌
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-line bg-surface/80 px-3 pb-8 pt-2 md:pb-3">
          <MapPin size={20} className="text-accent" />
          <span className="flex-1 rounded-full border border-line bg-canvas px-4 py-2.5 text-sm text-muted">Message…</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: "linear-gradient(135deg, #fa51a2, #fb7822)" }}>
            <ArrowUp size={18} />
          </span>
        </div>
      </div>
    </>
  );
}

/**
 * Explore with your travel twin (the real boarding pass), made-up people:
 * for posters and screenshots.
 */
export function TwinScreen() {
  const people = [
    { n: "Mia", c: "#FA51A2" },
    { n: "Jonas", c: "#4a1450" },
    { n: "Sofia", c: "#FB7822" },
    { n: "Leo", c: "#2b0b2e" },
  ];
  return (
    <div className="mx-auto max-w-2xl px-5 pt-7">
      <p className="eyebrow">Explore</p>
      <h1 className="mt-2 text-3xl">
        People you&rsquo;d <span className="italic text-accent">click with</span>
      </h1>
      <div className="mt-4 flex gap-4">
        {people.map((p) => (
          <div key={p.n} className="flex flex-col items-center gap-1">
            <span className="flex h-12 w-12 items-center justify-center rounded-full font-serif text-lg text-white" style={{ background: p.c }}>
              {p.n[0]}
            </span>
            <span className="text-xs">{p.n}</span>
          </div>
        ))}
      </div>
      <div className="mt-6">
        <BoardingPass
          me={{ display_name: "Kadri Tamm", avatar_url: null, username: "kadri" }}
          twins={[
            {
              id: "00000000-0000-0000-0000-000000000001",
              username: "lukas.berg",
              display_name: "Lukas Berg",
              avatar_url: null,
              visibility: "public",
              countries: 31,
              reason: "You've both seen Velvet Coast live · 17 countries in common · Also from Estonia",
              score: 9,
              following: false,
            },
          ]}
        />
      </div>
    </div>
  );
}
