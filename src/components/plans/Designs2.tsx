import Image from "next/image";
import { ArrowLeft, BedDouble, CalendarDays, Check, ChevronRight, Clock, MapPin, Navigation, Plane, Plus, Search, Ticket, TrainFront, Users, UtensilsCrossed, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Design previews (not wired to data): planning a trip or an event, with
// places found through Google Maps. Artists and venues are made up.

function MapsPin({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Z" fill="#EA4335" />
      <path d="M12 2a7 7 0 0 0-5.3 2.4L12 9.7V2Z" fill="#4285F4" />
      <path d="M6.7 4.4A7 7 0 0 0 5 9c0 1.3.4 2.7 1 4.1L12 9.7 6.7 4.4Z" fill="#FBBC04" />
      <path d="M6 13.1C7.9 17.4 12 22 12 22l2.6-3.2L12 9.7 6 13.1Z" fill="#34A853" />
      <circle cx="12" cy="9" r="2.6" fill="#fff" />
    </svg>
  );
}

/** Google asks for its name next to results from Google Maps. */
function FromGoogle() {
  return (
    <p className="flex items-center justify-end gap-1 px-1 pt-2 text-[10px] text-muted">
      Results from
      <span className="font-semibold tracking-tight">
        <span className="text-[#4285F4]">G</span>
        <span className="text-[#EA4335]">o</span>
        <span className="text-[#FBBC04]">o</span>
        <span className="text-[#4285F4]">g</span>
        <span className="text-[#34A853]">l</span>
        <span className="text-[#EA4335]">e</span>
      </span>
      Maps
    </p>
  );
}

function Top({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 px-5 pt-5">
      <ArrowLeft size={20} aria-hidden />
      <p className="text-sm font-semibold">{title}</p>
    </div>
  );
}

function Toggle({ on }: { on: "trip" | "event" }) {
  return (
    <div className="mt-4 grid grid-cols-2 rounded-full bg-raised p-1 text-sm font-semibold">
      {(
        [
          ["trip", Plane, "A trip"],
          ["event", Ticket, "An event"],
        ] as const
      ).map(([k, I, l]) => (
        <span key={k} className={cn("flex items-center justify-center gap-1.5 rounded-full py-2", on === k ? "bg-surface text-ink shadow-sm" : "text-muted")}>
          <I size={15} aria-hidden /> {l}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. What are you planning?                                           */
/* ------------------------------------------------------------------ */

export function ChooseScreen() {
  return (
    <div className="pb-10">
      <Top title="Plan" />
      <div className="px-5">
        <h1 className="mt-5 font-serif text-[2.1rem] leading-tight">What are you planning?</h1>
        <div className="mt-5 space-y-3">
          {[
            ["/site/photos/GR.jpg", Plane, "A trip", "Somewhere you're going: a country, a city, an island"],
            ["/site/events/e02.jpg", Ticket, "An event", "A concert, festival, match or race you're going to"],
          ].map(([src, Icon, t, d]) => {
            const I = Icon as typeof Plane;
            return (
              <div key={t as string} className="relative flex h-44 items-end overflow-hidden rounded-3xl">
                <Image src={src as string} alt="" fill sizes="340px" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" aria-hidden />
                <div className="relative flex w-full items-end justify-between gap-3 px-4 pb-4 text-white">
                  <div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur">
                      <I size={17} aria-hidden />
                    </span>
                    <p className="mt-2 font-serif text-2xl leading-none">{t as string}</p>
                    <p className="mt-1 text-xs text-white/80">{d as string}</p>
                  </div>
                  <ChevronRight size={20} className="mb-1 shrink-0" aria-hidden />
                </div>
              </div>
            );
          })}
        </div>

        <p className="eyebrow mt-8">Coming up</p>
        <ul className="card mt-2 divide-y divide-line">
          {[
            [Ticket, "Velvet Coast", "Harbour Arena, Tallinn · Sat 14 Mar", "In 3 weeks"],
            [Plane, "🇬🇷 Naxos and Paros", "12–19 Jun 2027 · 6 on your list", "In 6 months"],
          ].map(([Icon, t, d, when]) => {
            const I = Icon as typeof Plane;
            return (
              <li key={t as string} className="flex items-center gap-3 px-3.5 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <I size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t as string}</span>
                  <span className="block truncate text-xs text-muted">{d as string}</span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-accent">{when as string}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. A trip: anywhere on Google Maps                                  */
/* ------------------------------------------------------------------ */

export function TripWhereScreen() {
  return (
    <div className="pb-10">
      <Top title="Plan a trip" />
      <div className="px-5">
        <Toggle on="trip" />
        <h1 className="mt-5 font-serif text-3xl leading-tight">Where are you going?</h1>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Paros, Greece"].map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-white">
              <MapPin size={12} aria-hidden /> {p} <X size={12} aria-hidden />
            </span>
          ))}
        </div>

        <div className="relative mt-3">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <div className="field pl-10 text-sm">
            Naxo<span className="animate-pulse">|</span>
          </div>
        </div>
        <div className="card mt-1.5 overflow-hidden shadow-lg">
          <ul className="divide-y divide-line">
            {[
              ["Naxos", "Greece", "Island"],
              ["Naxos Town (Chora)", "Naxos, Greece", "Town"],
              ["Naxos Island National Airport", "Naxos, Greece", "Airport"],
              ["Giardini-Naxos", "Messina, Italy", "Town"],
            ].map(([main, sub, kind], i) => (
              <li key={main} className={cn("flex items-center gap-3 px-3.5 py-2.5", i === 0 && "bg-raised")}>
                <MapsPin />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{main}</span>
                  <span className="block truncate text-xs text-muted">{sub}</span>
                </span>
                <span className="text-[10px] uppercase tracking-wide text-muted">{kind}</span>
              </li>
            ))}
          </ul>
        </div>
        <FromGoogle />

        <p className="mt-4 text-xs text-muted">A country, a city, an island, a national park or a single hotel: anything on Google Maps. Add as many stops as you like.</p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {[
            ["From", "Sat 12 Jun"],
            ["Until", "Sat 19 Jun"],
          ].map(([l, v]) => (
            <div key={l} className="card px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{l}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                <CalendarDays size={14} className="text-accent" aria-hidden /> {v}
              </p>
            </div>
          ))}
        </div>
        <span className="mt-5 flex justify-center rounded-full bg-accent py-3 text-sm font-semibold text-white">Plan my trip</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. An event: from the listings, or your own                         */
/* ------------------------------------------------------------------ */

export function EventWhichScreen() {
  return (
    <div className="pb-10">
      <Top title="Plan an event" />
      <div className="px-5">
        <Toggle on="event" />
        <h1 className="mt-5 font-serif text-3xl leading-tight">Which event?</h1>
        <div className="relative mt-3">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <div className="field pl-10 text-sm">
            velvet coast<span className="animate-pulse">|</span>
          </div>
        </div>

        <p className="eyebrow mt-4">On sale</p>
        <ul className="card mt-2 divide-y divide-line">
          {[
            ["Mar", "14", "Velvet Coast", "Harbour Arena, Tallinn"],
            ["Mar", "17", "Velvet Coast", "Olympia Hall, Riga"],
            ["Apr", "2", "Velvet Coast", "Kulttuuritalo, Helsinki"],
          ].map(([m, d, t, where], i) => (
            <li key={where} className={cn("flex items-center gap-3 px-3.5 py-2.5", i === 0 && "bg-accent-soft/60")}>
              <span className="flex w-11 shrink-0 flex-col items-center rounded-md border border-line bg-surface py-1 leading-tight">
                <span className="text-[10px] font-semibold uppercase text-accent">{m}</span>
                <span className="font-serif text-lg">{d}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{t}</span>
                <span className="block truncate text-xs text-muted">{where}</span>
              </span>
              {i === 0 && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                  <Check size={13} aria-hidden />
                </span>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-2xl border border-dashed border-line p-4">
          <p className="text-sm font-semibold">Not on the list?</p>
          <p className="mt-0.5 text-xs text-muted">A friend&rsquo;s wedding, a local festival, a race. Add it yourself.</p>
          <div className="mt-3 space-y-2">
            <div className="field text-sm text-muted">What is it?</div>
            <div className="grid grid-cols-[1fr_1.3fr] gap-2">
              <div className="field flex items-center gap-1.5 text-sm text-muted">
                <CalendarDays size={14} aria-hidden /> Date
              </div>
              <div className="field flex items-center gap-1.5 text-sm text-muted">
                <MapsPin size={14} /> Where
              </div>
            </div>
          </div>
        </div>
        <span className="mt-5 flex justify-center rounded-full bg-accent py-3 text-sm font-semibold text-white">Plan it</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. An event you're planning                                         */
/* ------------------------------------------------------------------ */

export function EventPlanScreen() {
  return (
    <div className="pb-10">
      <div className="relative flex h-60 items-end overflow-hidden bg-[#14110d]">
        <Image src="/site/events/e02.jpg" alt="" fill sizes="400px" className="object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" aria-hidden />
        <ArrowLeft size={20} className="absolute left-4 top-4 text-white" aria-hidden />
        <div className="relative w-full px-5 pb-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">Your next event · in 3 weeks</p>
          <h1 className="mt-1 font-serif text-4xl leading-none">Velvet Coast</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
            <MapPin size={13} aria-hidden /> Harbour Arena, Tallinn · Sat 14 Mar
          </p>
        </div>
      </div>

      <div className="px-5">
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["18:30", "doors"],
            ["20:00", "show"],
            ["3", "friends going"],
          ].map(([n, l]) => (
            <div key={l} className="card px-2 py-2.5">
              <p className="font-serif text-2xl leading-none">{n}</p>
              <p className="mt-1 text-[11px] text-muted">{l}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-6 font-serif text-xl">Your plan</h2>
        <ul className="card mt-2.5 divide-y divide-line">
          {[
            [Ticket, "Tickets", "Bought · 2 standing", true],
            [TrainFront, "Getting there", "Tram 2 to Harbour, then 6 min on foot", false],
            [BedDouble, "Where to stay", "Coming from Tartu? Hotels near the arena", false],
          ].map(([Icon, t, d, done]) => {
            const I = Icon as typeof Ticket;
            return (
              <li key={t as string} className="flex items-center gap-3 px-3.5 py-3">
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", done ? "bg-accent text-white" : "bg-accent-soft text-accent")}>
                  {done ? <Check size={15} aria-hidden /> : <I size={15} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t as string}</span>
                  <span className="block truncate text-xs text-muted">{d as string}</span>
                </span>
                {!done && <Navigation size={15} className="shrink-0 text-muted" aria-hidden />}
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex items-baseline justify-between">
          <h2 className="font-serif text-xl">Before the show</h2>
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <MapsPin size={12} /> near the arena
          </span>
        </div>
        <ul className="mt-2.5 space-y-2">
          {[
            [UtensilsCrossed, "Kalamaja Kitchen", "Restaurant · 400 m"],
            [UtensilsCrossed, "Harbour Ramen", "Restaurant · 650 m"],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Ticket;
            return (
              <li key={t as string} className="card flex items-center gap-3 px-3.5 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-muted">
                  <I size={15} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t as string}</span>
                  <span className="block text-xs text-muted">{d as string}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold">
                  <Plus size={12} aria-hidden /> Add
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 rounded-2xl border border-accent/30 bg-accent-soft p-4">
          <p className="flex items-center gap-2 font-serif text-lg">
            <Users size={17} className="text-accent" aria-hidden /> Going alone?
          </p>
          <p className="mt-1 text-sm text-muted">Kai and Jonas are looking for company.</p>
        </div>

        <ul className="card mt-4 divide-y divide-line">
          {[
            [Clock, "Good to know", "Small bags only, empty bottles"],
            [Users, "Talk", "18 messages from people going"],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Ticket;
            return (
              <li key={t as string} className="flex items-center gap-3 px-3.5 py-3">
                <I size={17} className="shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t as string}</span>
                  <span className="block truncate text-xs text-muted">{d as string}</span>
                </span>
                <ChevronRight size={16} className="text-muted" aria-hidden />
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
