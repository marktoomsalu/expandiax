import Image from "next/image";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Droplets,
  Heart,
  Landmark,
  MapPin,
  MessageCircle,
  Plus,
  Sparkles,
  Ticket,
  Users,
  UtensilsCrossed,
  Waves,
} from "lucide-react";
import { cn } from "@/lib/utils";
import photos from "@/data/countryPhotos.json";
import { stockUrl } from "@/lib/stockPhotos";

// Design previews (not wired to data): the upcoming event page, a planned
// trip with its list and suggestions, the Google Maps import, and the
// "welcome home" reminder. Example people are the homepage demo's AI-made
// faces; artists and venues are made up.

const P = {
  mia: "/site/people/mia.jpg",
  leo: "/site/people/leo.jpg",
  anna: "/site/people/anna.jpg",
  jonas: "/site/people/jonas.jpg",
  sara: "/site/people/sara.jpg",
  kai: "/site/people/kai.jpg",
};

function Face({ src, size = 28, className }: { src: string; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-full ring-2 ring-surface", className)} style={{ width: size, height: size }}>
      <Image src={src} alt="" fill sizes={`${size * 2}px`} className="object-cover" />
    </span>
  );
}

function Faces({ list, size = 26 }: { list: string[]; size?: number }) {
  return (
    <span className="flex">
      {list.map((s, i) => (
        <Face key={s} src={s} size={size} className={i ? "-ml-2" : ""} />
      ))}
    </span>
  );
}

function Section({ title, action, children }: { title: string; action?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between">
        <h3 className="font-serif text-xl">{title}</h3>
        {action && <span className="text-xs font-semibold text-accent">{action}</span>}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 1. An upcoming event                                                */
/* ------------------------------------------------------------------ */

export function UpcomingEventScreen() {
  return (
    <div className="pb-10">
      <div className="relative flex h-72 items-end overflow-hidden bg-[#14110d]">
        <Image src="/site/events/e02.jpg" alt="" fill sizes="400px" className="object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" aria-hidden />
        <ArrowLeft size={20} className="absolute left-4 top-4 text-white" aria-hidden />
        <div className="relative w-full px-5 pb-5 text-white">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
            <Ticket size={12} aria-hidden /> Concert · Sat 14 Mar 2027
          </p>
          <h1 className="mt-1.5 font-serif text-4xl leading-none">Velvet Coast</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
            <MapPin size={13} aria-hidden /> Harbour Arena, Tallinn
          </p>
          <span className="mt-3 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">In 3 weeks</span>
        </div>
      </div>

      <div className="px-5">
        {/* Going */}
        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <span className="flex items-center justify-center gap-2 rounded-full bg-accent py-2.5 text-sm font-semibold text-white">
            <Check size={16} aria-hidden /> I&rsquo;m going
          </span>
          <span className="flex items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-sm font-semibold">
            <Ticket size={15} aria-hidden /> Tickets
          </span>
        </div>
        <div className="card mt-3 flex items-center gap-3 px-3.5 py-3">
          <Faces list={[P.mia, P.leo, P.sara]} />
          <p className="flex-1 text-sm">
            <b className="font-semibold">Mia, Leo and Sara</b> <span className="text-muted">are going · 214 in all</span>
          </p>
        </div>

        {/* Find company */}
        <div className="mt-3 rounded-2xl border border-accent/30 bg-accent-soft p-4">
          <p className="flex items-center gap-2 font-serif text-lg">
            <Users size={17} className="text-accent" aria-hidden /> Going alone?
          </p>
          <p className="mt-1 text-sm text-muted">Say you&rsquo;re up for company. Only people going to this concert see it.</p>
          <div className="mt-3 flex items-center gap-2">
            <Faces list={[P.kai, P.jonas]} size={24} />
            <span className="text-xs text-muted">Kai and Jonas are looking for company</span>
          </div>
          <span className="mt-3 inline-flex rounded-full bg-ink px-4 py-2 text-xs font-semibold text-surface">I&rsquo;m up for company</span>
        </div>

        {/* Talk */}
        <Section title="Talk" action="See all 18">
          <ul className="space-y-3">
            {[
              [P.kai, "Kai", "2h", "Coming by train from Tartu. Anyone want to grab food before doors?", 4],
              [P.sara, "Sara", "5h", "Is the floor standing only? Thinking of seats in block C.", 2],
            ].map(([src, name, ago, text, replies]) => (
              <li key={name as string} className="card px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <Face src={src as string} size={26} />
                  <span className="text-sm font-semibold">{name}</span>
                  <span className="text-xs text-muted">{ago}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed">{text}</p>
                <p className="mt-1.5 flex items-center gap-1 text-xs text-muted">
                  <MessageCircle size={12} aria-hidden /> {replies} replies
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-2.5 rounded-full border border-line px-4 py-2.5 text-sm text-muted">Ask the people going…</div>
        </Section>

        {/* Good to know */}
        <Section title="Good to know">
          <ul className="card divide-y divide-line">
            {[
              [Clock, "Doors 18:30 · Show 20:00", "Support act at 19:15"],
              [Droplets, "Water bottles", "Empty plastic bottles only, free water inside"],
              [Ticket, "Bags", "Small bags only, nothing bigger than A4"],
              [MapPin, "Getting there", "Tram 2 to Harbour, 6 min walk"],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Clock;
              return (
                <li key={t as string} className="flex gap-3 px-3.5 py-3">
                  <I size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>
                    <span className="block text-sm font-semibold">{t as string}</span>
                    <span className="block text-xs text-muted">{d as string}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[11px] text-muted">From the organiser · updated 2 days ago</p>
        </Section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. A planned trip                                                   */
/* ------------------------------------------------------------------ */

const LIST = [
  { icon: Coffee, name: "Café Pelagos", where: "Naxos town", from: "Google Maps", done: false },
  { icon: Landmark, name: "Portara", where: "Naxos", from: "Anna's tip", done: false },
  { icon: UtensilsCrossed, name: "Taverna To Limanaki", where: "Paros", from: "You", done: false },
  { icon: Waves, name: "Plaka beach", where: "Naxos", from: "Google Maps", done: false },
];

export function PlannedTripScreen() {
  return (
    <div className="pb-10">
      <div className="relative h-56 overflow-hidden">
        <Image src="/site/photos/GR.jpg" alt="" fill sizes="400px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/30" aria-hidden />
        <ArrowLeft size={20} className="absolute left-4 top-4 text-white" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 px-5 pb-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">Your next trip</p>
          <h1 className="mt-1 font-serif text-4xl leading-none">🇬🇷 Greece</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
            <CalendarDays size={13} aria-hidden /> 12–19 Jun 2027 · Naxos, Paros
          </p>
        </div>
      </div>

      <div className="px-5">
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["58", "days to go"],
            ["8", "days away"],
            ["4", "on your list"],
          ].map(([n, l]) => (
            <div key={l} className="card px-2 py-2.5">
              <p className="font-serif text-2xl leading-none">{n}</p>
              <p className="mt-1 text-[11px] text-muted">{l}</p>
            </div>
          ))}
        </div>

        <Section title="Your list" action="+ Add">
          <ul className="card divide-y divide-line">
            {LIST.map((p) => (
              <li key={p.name} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <p.icon size={15} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {p.where} · {p.from}
                  </span>
                </span>
                <span className="h-5 w-5 rounded-full border-2 border-line" aria-hidden />
              </li>
            ))}
          </ul>
          <div className="mt-2.5 flex items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-3">
            <GoogleMapsPin />
            <span className="flex-1 text-sm">
              <b className="font-semibold">Bring your Google Maps places</b>
              <span className="block text-xs text-muted">Your saved places in Greece, added to this list</span>
            </span>
            <ChevronRight size={16} className="text-muted" aria-hidden />
          </div>
        </Section>

        <Section title="From people who've been">
          <div className="card px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <Face src={P.anna} size={34} />
              <p className="flex-1 text-sm">
                <b className="font-semibold">Anna</b> <span className="text-muted">was on Naxos in 2022</span>
              </p>
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">Ask</span>
            </div>
            <p className="mt-2 font-serif text-[15px] italic leading-snug">&ldquo;Sunset at the Portara, then dinner in the old town. Every evening.&rdquo;</p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold">
              <Plus size={12} aria-hidden /> Add Portara to my list
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 px-1">
            <Faces list={[P.sara, P.mia]} size={22} />
            <span className="text-xs text-muted">Sara and Mia have been to Greece too</span>
          </div>
        </Section>

        <Section title="Suggested for you" action="See all">
          <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
            {[
              ["Sights", "The old temple ruins", photos.GR[2].raw],
              ["Restaurants", "Tables by the water", photos.GR[0].raw],
              ["Boat trips", "The blue caves", photos.GR[1].raw],
            ].map(([k, t, raw]) => (
              <div key={t} className="w-36 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="relative h-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stockUrl(raw, 300, "3:2", 70)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                </div>
                <div className="px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-accent">{k}</p>
                  <p className="text-xs font-semibold leading-snug">{t}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="While you're there">
          <div className="card flex items-center gap-3 px-3.5 py-3">
            <span className="flex w-11 shrink-0 flex-col items-center rounded-md border border-line bg-raised py-1 leading-tight">
              <span className="text-[10px] font-semibold uppercase text-accent">Jun</span>
              <span className="font-serif text-lg">15</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">Summer Tide Festival</span>
              <span className="block truncate text-xs text-muted">Paros · 2 days after you land</span>
            </span>
            <Heart size={17} className="text-muted" aria-hidden />
          </div>
        </Section>
      </div>
    </div>
  );
}

function GoogleMapsPin() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Z" fill="#EA4335" />
      <path d="M12 2a7 7 0 0 0-5.3 2.4L12 9.7V2Z" fill="#4285F4" />
      <path d="M6.7 4.4A7 7 0 0 0 5 9c0 1.3.4 2.7 1 4.1L12 9.7 6.7 4.4Z" fill="#FBBC04" />
      <path d="M6 13.1C7.9 17.4 12 22 12 22l2.6-3.2L12 9.7 6 13.1Z" fill="#34A853" />
      <circle cx="12" cy="9" r="2.6" fill="#fff" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Bringing places in from Google Maps                              */
/* ------------------------------------------------------------------ */

export function GoogleImportScreen() {
  return (
    <div className="relative flex min-h-full flex-col justify-end">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <PlannedTripScreen />
      </div>
      <div className="absolute inset-0 bg-black/45" aria-hidden />
      <div className="relative rounded-t-[28px] bg-surface px-5 pb-8 pt-3 shadow-2xl">
        <span className="mx-auto block h-1.5 w-10 rounded-full bg-line" aria-hidden />
        <div className="mt-4 flex items-center gap-3">
          <GoogleMapsPin />
          <div>
            <p className="font-serif text-xl leading-tight">Your Google Maps places</p>
            <p className="text-xs text-muted">Pick what comes along to Greece</p>
          </div>
        </div>

        <p className="eyebrow mt-5">Your lists</p>
        <ul className="mt-2 space-y-2">
          {[
            ["Greece 2027", 14, 14, true],
            ["Want to go", 63, 6, true],
            ["Starred places", 120, 3, false],
            ["Coffee around the world", 41, 2, false],
          ].map(([name, all, here, on]) => (
            <li key={name as string} className={cn("flex items-center gap-3 rounded-2xl border px-3.5 py-3", on ? "border-accent bg-accent-soft" : "border-line")}>
              <span className={cn("flex h-5 w-5 items-center justify-center rounded-md border-2", on ? "border-accent bg-accent text-white" : "border-line")}>
                {on && <Check size={13} aria-hidden />}
              </span>
              <span className="flex-1">
                <span className="block text-sm font-semibold">{name as string}</span>
                <span className="block text-xs text-muted">
                  {here as number} in Greece · {all as number} places
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-2xl bg-raised px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles size={14} className="text-accent" aria-hidden /> 20 places in Greece
          </p>
          <p className="mt-0.5 text-xs text-muted">Only places in Greece are added. Nothing else from your Google account is kept.</p>
        </div>

        <span className="mt-5 flex justify-center rounded-full bg-accent py-3 text-sm font-semibold text-white">Add 20 places to my trip</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Welcome home: the reminder after a trip                          */
/* ------------------------------------------------------------------ */

export function WelcomeHomeScreen() {
  return (
    <div className="relative flex min-h-full flex-col items-center overflow-hidden bg-[#1b1220] px-3 pt-20 text-white">
      <Image src="/site/photos/GR.jpg" alt="" fill sizes="400px" className="object-cover opacity-55 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/50" aria-hidden />
      <p className="relative font-sans text-lg font-medium text-white/85">Sunday 20 June</p>
      <p className="relative font-sans text-[5.5rem] font-semibold leading-none tracking-tight">9:41</p>

      <div className="relative mt-auto mb-28 w-full space-y-2">
        {[
          ["Welcome home from Greece 🇬🇷", "312 photos from Naxos and Paros are waiting. Add your favourites to the trip while it's fresh.", "now"],
        ].map(([t, b, when]) => (
          <div key={t} className="rounded-[22px] bg-white/75 px-3.5 py-3 text-[#1b1220] backdrop-blur-xl">
            <div className="flex items-start gap-2.5">
              <Image src="/icon-192.png" alt="" width={38} height={38} className="rounded-[9px]" />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between text-[13px]">
                  <b className="font-semibold">{t}</b>
                  <span className="text-[#1b1220]/50">{when}</span>
                </div>
                <p className="text-[13px] leading-snug">{b}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
