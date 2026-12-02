"use client";

import { useState } from "react";
import { CalendarDays, Gift, Globe2, Heart, Mail, MapPinned, Sparkles, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { AtlasArt, CalendarArt, Framed, OurWorldArt, PocketAtlasArt, PostcardsArt, StubsArt, TerrainArt, type FrameStyle } from "./Mockups";
import { KeepsakesContext, SAMPLE_DATA, type KeepsakesData } from "./data";

type Option = { key: string; label: string; add?: number };
type Group = { id: string; label: string; options: Option[] };

type Product = {
  id: string;
  name: string;
  icon: typeof Globe2;
  tint: string;
  line: string;
  madeFrom: string[];
  base: number;
  groups: Group[];
  where: string;
};

const FRAMES: Group = {
  id: "frame",
  label: "Frame",
  options: [
    { key: "oak", label: "Oak", add: 40 },
    { key: "black", label: "Black", add: 40 },
    { key: "white", label: "White", add: 40 },
    { key: "none", label: "Print only" },
  ],
};

function productsFor(d: KeepsakesData): Product[] {
  const { world: WORLD, countryMaps: COUNTRY_MAPS, events: EVENTS, friend, postcards: POSTCARDS, magnets: MAGNETS } = d;
  const FRIEND = friend ?? { name: "a friend", codes: [] };
  const photos = WORLD.filter((c) => d.countryPhoto[c]).length;
  return [
  {
    id: "atlas",
    name: "The Atlas of You",
    icon: Globe2,
    tint: "#FA51A2",
    line: "Your world as a fine-art print, every country you’ve been to filled with a photo you took there.",
    madeFrom: [`${WORLD.length} countries`, `${photos} of your photos`],
    base: 39,
    groups: [
      { id: "view", label: "See it", options: [{ key: "wall", label: "On the wall" }, { key: "close", label: "Up close" }] },
      { id: "look", label: "Look", options: [{ key: "photos", label: "Your photos" }, { key: "ink", label: "Ink" }] },
      { id: "size", label: "Size", options: [{ key: "30x40", label: "30 × 40" }, { key: "50x70", label: "50 × 70", add: 20 }, { key: "70x100", label: "70 × 100", add: 50 }] },
      FRAMES,
    ],
    where: "My World, under your globe",
  },
  {
    id: "terrain",
    name: "Where I’ve Been",
    icon: MapPinned,
    tint: "#4a1450",
    line: "One country, its mountains and coastline, and every place you went in it, as a print you’d frame.",
    madeFrom: ["Your places in each country", "Real terrain"],
    base: 35,
    groups: [
      { id: "country", label: "Country", options: Object.entries(COUNTRY_MAPS).map(([k, v]) => ({ key: k, label: v.name })) },
      { id: "size", label: "Size", options: [{ key: "a3", label: "A3" }, { key: "50x70", label: "50 × 70", add: 20 }] },
      FRAMES,
    ],
    where: "Each country’s map, next to Share",
  },
  {
    id: "calendar",
    name: "The Calendar That Remembers",
    icon: CalendarDays,
    tint: "#FB7822",
    line: "2027, where every month shows what you were doing that month in years past, right on the days it happened.",
    madeFrom: ["Your trips and events", "Your photos, month by month"],
    base: 29,
    groups: [
      { id: "look", label: "Each month", options: [{ key: "photo", label: "A photo" }, { key: "map", label: "A map" }] },
      { id: "size", label: "Size", options: [{ key: "a4", label: "A4" }, { key: "a3", label: "A3", add: 10 }] },
    ],
    where: "In December, and on Wrapped",
  },
  {
    id: "stubs",
    name: "Encore Stubs",
    icon: Ticket,
    tint: "#FA51A2",
    line: "Your concerts, festivals and matches as ticket stubs: the venue, the date, your seat and the moment that stuck.",
    madeFrom: [`${EVENTS.length} of your events`, "Your ratings and notes"],
    base: 24,
    groups: [{ id: "format", label: "As", options: [{ key: "magnets", label: "Acrylic magnets" }, { key: "framed", label: "A framed set", add: 35 }] }],
    where: "On every event, and after a big night out of the calendar",
  },
  {
    id: "postcards",
    name: "Postcards From Your Past",
    icon: Mail,
    tint: "#2b0b2e",
    line: "A real postcard from each trip, with your photo, the postmark of the day and your own words from the memory. We can post them to the people who were there.",
    madeFrom: [`${POSTCARDS.length} trips`, "Your notes", "Who was there"],
    base: 14,
    groups: [
      { id: "card", label: "Card", options: POSTCARDS.map((p, i) => ({ key: String(i), label: p.place })) },
      { id: "side", label: "Side", options: [{ key: "front", label: "Front" }, { key: "back", label: "Back" }] },
      { id: "send", label: "Send to", options: [{ key: "me", label: "Me" }, { key: "them", label: "The people who were there", add: 4 }] },
    ],
    where: "On a trip, next to who was there",
  },
  {
    id: "ourworld",
    name: "Our World",
    icon: Heart,
    tint: "#FB7822",
    line: `Two people, one map: your countries, theirs, and the ones you’ve both stood in. A gift that’s already personal.`,
    madeFrom: [`You and ${FRIEND.name}`, "World Connect"],
    base: 45,
    groups: [{ id: "size", label: "Size", options: [{ key: "30x40", label: "30 × 40" }, { key: "50x70", label: "50 × 70", add: 20 }] }, FRAMES],
    where: "After World Connect, and on a friend’s profile",
  },
  {
    id: "pocket",
    name: "Pocket Atlas",
    icon: Sparkles,
    tint: "#4a1450",
    line: "A magnet for every country you’ve been to, its outline and the year you first went. A new one each time you add a country.",
    madeFrom: [`${MAGNETS.length} countries to start`, "The year you first went"],
    base: 39,
    groups: [
      { id: "finish", label: "Finish", options: [{ key: "paper", label: "Paper" }, { key: "night", label: "Night" }] },
      { id: "pack", label: "Pack", options: [{ key: "all", label: `All ${MAGNETS.length}` }, { key: "one", label: "Just the newest", add: -33 }] },
    ],
    where: "Each time you add a country",
  },
  ];
}

/** Their memories, with the example's only where they don't have enough yet. */
function merged(own: KeepsakesData | null): KeepsakesData {
  if (!own) return SAMPLE_DATA;
  const ex = new Set(own.examples);
  const S = SAMPLE_DATA;
  return {
    ...own,
    world: ex.has("atlas") ? S.world : own.world,
    countryPhoto: ex.has("atlas") ? S.countryPhoto : own.countryPhoto,
    home: ex.has("atlas") ? S.home : own.home,
    countryMaps: ex.has("terrain") ? S.countryMaps : own.countryMaps,
    calendar: ex.has("calendar") ? S.calendar : own.calendar,
    events: ex.has("stubs") ? S.events : own.events,
    postcards: ex.has("postcards") ? S.postcards : own.postcards,
    friend: ex.has("ourworld") ? S.friend : own.friend,
    magnets: ex.has("pocket") ? S.magnets : own.magnets,
  };
}

function Art({ id, sel }: { id: string; sel: Record<string, string> }) {
  const frame = (sel.frame ?? "oak") as FrameStyle;
  switch (id) {
    case "atlas":
      if (sel.view === "close")
        // Up close: the paper, and your photos inside the countries.
        return (
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-[#fffdfa] shadow-inner">
            <div className="absolute left-0 top-0 w-full origin-[24%_34%] scale-[2.7] p-[3%]">
              <AtlasArt look={(sel.look ?? "photos") as "photos" | "ink"} />
            </div>
          </div>
        );
      return (
        <Framed frame={frame} width="88%" ratio={sel.size === "30x40" ? "4/3" : sel.size === "70x100" ? "10/7" : "7/5"}>
          <AtlasArt look={(sel.look ?? "photos") as "photos" | "ink"} />
        </Framed>
      );
    case "terrain":
      return (
        <Framed frame={frame} ratio={sel.size === "a3" ? "297/420" : "5/7"}>
          <TerrainArt country={sel.country ?? "IT"} />
        </Framed>
      );
    case "calendar":
      return <CalendarArt look={(sel.look ?? "photo") as "photo" | "map"} />;
    case "stubs":
      return <StubsArt format={(sel.format ?? "magnets") as "magnets" | "framed"} />;
    case "postcards":
      return <PostcardsArt side={(sel.side ?? "front") as "front" | "back"} index={Number(sel.card ?? 0)} />;
    case "ourworld":
      return (
        <Framed frame={frame} width="88%" ratio={sel.size === "30x40" ? "4/3" : "7/5"}>
          <OurWorldArt />
        </Framed>
      );
    case "pocket":
      return <PocketAtlasArt finish={(sel.finish ?? "paper") as "paper" | "night"} />;
  }
  return null;
}

const defaults = (p: Product) => Object.fromEntries(p.groups.map((g) => [g.id, g.options[0].key]));

/**
 * Keepsakes, the design preview: things to hold, hang and give, made from
 * what's already in someone's ExpandiaX. Pick one and it's already yours;
 * change a choice and it changes in front of you. No checkout yet.
 */
export function KeepsakesPreview({ own = null }: { own?: KeepsakesData | null }) {
  const data = merged(own);
  const PRODUCTS = productsFor(data);
  const [pid, setPid] = useState(PRODUCTS[0].id);
  const [picks, setPicks] = useState<Record<string, Record<string, string>>>(() => Object.fromEntries(PRODUCTS.map((p) => [p.id, defaults(p)])));
  const p = PRODUCTS.find((x) => x.id === pid)!;
  const sel = picks[pid];
  const price = p.base + p.groups.reduce((n, g) => n + (g.options.find((o) => o.key === sel[g.id])?.add ?? 0), 0);

  const example = !data.own || data.examples.includes(pid);
  return (
    <KeepsakesContext.Provider value={data}>
    <div className="min-h-screen bg-[#fbf5f0] pb-24 text-[#2b0b2e]">
      <div className="mx-auto max-w-5xl px-4 pt-8 md:px-8 md:pt-14">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-[#FA51A2]">Keepsakes · preview</p>
        <h1 className="mt-2 max-w-2xl font-serif text-[2.4rem] leading-[1.02] md:text-6xl">
          Bring your memories <span className="italic text-[#FA51A2]">home.</span>
        </h1>
        <p className="mt-3 max-w-xl text-[0.95rem] leading-relaxed text-[#2b0b2e]/65 md:text-lg">
          Things to hold, hang and give, made from the places and moments already in your ExpandiaX. Nothing to upload and nothing to design: it&rsquo;s yours the moment you open it.
        </p>
      </div>

      {/* The keepsakes, side by side */}
      <div className="no-scrollbar mt-7 flex gap-2.5 overflow-x-auto px-4 pb-2 md:mx-auto md:max-w-5xl md:flex-wrap md:px-8">
        {PRODUCTS.map((x) => (
          <button
            key={x.id}
            onClick={() => setPid(x.id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full border py-2 pl-2 pr-4 text-sm font-medium transition",
              x.id === pid ? "border-[#2b0b2e] bg-[#2b0b2e] text-white" : "border-[#2b0b2e]/12 bg-white text-[#2b0b2e] hover:border-[#2b0b2e]/30"
            )}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: x.id === pid ? "rgba(255,255,255,0.15)" : `${x.tint}1f`, color: x.id === pid ? "#fff" : x.tint }}>
              <x.icon size={15} aria-hidden />
            </span>
            {x.name}
          </button>
        ))}
      </div>

      {/* The studio: it, and the few choices that matter */}
      <div className="mx-auto mt-5 grid max-w-5xl gap-6 px-4 md:mt-8 md:grid-cols-[1.1fr_1fr] md:gap-10 md:px-8">
        <div className="md:sticky md:top-8 md:self-start">
          <div key={pid} className="relative animate-[keepIn_0.5s_cubic-bezier(0.2,0.7,0.2,1)] [container-type:inline-size]">
            <Art id={pid} sel={sel} />
            {data.own && example && (
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#2b0b2e]/70 shadow-sm">Example: add more and it becomes yours</span>
            )}
          </div>
        </div>

        <div>
          <h2 className="font-serif text-3xl leading-tight md:text-4xl">{p.name}</h2>
          <p className="mt-2 leading-relaxed text-[#2b0b2e]/70">{p.line}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2b0b2e]/45">Made from</span>
            {p.madeFrom.map((m) => (
              <span key={m} className="rounded-full bg-[#FA51A2]/10 px-2.5 py-1 text-xs font-medium text-[#c2276f]">
                {m}
              </span>
            ))}
          </div>

          <div className="mt-6 space-y-5">
            {p.groups.map((g) => (
              <div key={g.id}>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2b0b2e]/45">{g.label}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {g.options.map((o) => (
                    <button
                      key={o.key}
                      onClick={() => setPicks((all) => ({ ...all, [pid]: { ...all[pid], [g.id]: o.key } }))}
                      className={cn(
                        "rounded-2xl border px-3.5 py-2 text-sm transition",
                        sel[g.id] === o.key ? "border-[#2b0b2e] bg-white font-semibold shadow-sm" : "border-[#2b0b2e]/10 bg-white/50 text-[#2b0b2e]/70 hover:border-[#2b0b2e]/25"
                      )}
                    >
                      {o.label}
                      {o.add ? <span className="ml-1.5 text-xs text-[#2b0b2e]/45">{o.add > 0 ? `+€${o.add}` : `€${p.base + o.add}`}</span> : null}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-4 rounded-3xl bg-white p-4 shadow-[0_10px_30px_-18px_rgba(43,11,46,0.35)]">
            <div className="flex-1">
              <p className="font-serif text-3xl leading-none">€{price}</p>
              <p className="mt-1 text-xs text-[#2b0b2e]/55">Printed in Europe · at your door in 4–7 days</p>
            </div>
            <button disabled className="flex items-center gap-2 rounded-full bg-[#2b0b2e] px-5 py-3.5 text-sm font-semibold text-white opacity-90">
              <Gift size={16} aria-hidden /> Make it
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-[#2b0b2e]/45">Preview only: checkout comes next. Prices are a first idea.</p>

          <div className="mt-8 rounded-3xl border border-[#2b0b2e]/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2b0b2e]/45">Where you&rsquo;d find it</p>
            <p className="mt-1.5 text-sm text-[#2b0b2e]/75">{p.where}. Never a shop to browse: it&rsquo;s offered where the memory already is.</p>
          </div>
        </div>
      </div>

      <p className="mx-auto mt-16 max-w-md px-4 text-center text-xs text-[#2b0b2e]/45">
        {data.own
          ? `Made from your own ExpandiaX, ${data.name}. Only you can see this page with your memories in it.`
          : `Example memories (${data.name}’s). Signed in, every keepsake is made from your own countries, photos, trips, events and friends.`}
      </p>
      <style>{`@keyframes keepIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}`}</style>
    </div>
    </KeepsakesContext.Provider>
  );
}
