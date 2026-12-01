import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass, Map, Ticket } from "lucide-react";
import { StoreBadges } from "@/components/AppStoreBadge";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appStore";
import { company } from "@/lib/company";

// Same as the site footer (SiteChrome is a client module, so not imported from there).
const INSTAGRAM_URL = "https://www.instagram.com/expandiax.app/";
const TIKTOK_URL = "https://www.tiktok.com/@expandiax";

/** Floating bar at the top: the mark, where to go, and the one thing to do. */
export function PillNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[max(0.6rem,env(safe-area-inset-top))] md:px-4 md:pt-3">
      <nav className="flex w-full max-w-4xl items-center justify-between rounded-full border border-white/10 bg-[#160620]/85 py-1.5 pl-3 pr-1.5 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] backdrop-blur-xl md:pl-4">
        <Link href="/" className="flex items-center gap-2 text-white" aria-label="ExpandiaX home">
          <Image src="/logo-mark-white.svg" alt="" width={22} height={22} />
          <span className="hidden font-serif text-lg sm:inline">ExpandiaX</span>
        </Link>
        <div className="flex items-center text-[0.8rem] md:gap-1 md:text-sm">
          <Link href="/explore" className="rounded-full px-2.5 py-2 text-white/75 transition hover:text-white md:px-3">
            Explore
          </Link>
          <Link href="/partners" className="rounded-full px-2.5 py-2 text-white/75 transition hover:text-white md:px-3">
            Partners
          </Link>
          <Link href="/sign-in" className="rounded-full px-2.5 py-2 text-white/75 transition hover:text-white md:px-3">
            Sign in
          </Link>
          <a href="#get-app" className="ml-1 rounded-full bg-white px-3.5 py-2 font-semibold text-[#2b0b2e] transition hover:bg-[#ffd1e8] md:px-4">
            Get the app
          </a>
        </div>
      </nav>
    </header>
  );
}

const PARTNERS = [
  { icon: Ticket, title: "Festivals & events", body: "A home for your crowd’s memories, long after the night." },
  { icon: Compass, title: "Tours & experiences", body: "In front of people at the moment they plan what’s next." },
  { icon: Map, title: "Destinations", body: "See who dreams of you, and meet them where they plan." },
];

export function PartnersBand() {
  return (
    <section className="bg-[#fbf5f0] px-4 pb-20 text-[#2b0b2e] md:pb-28" aria-labelledby="partners-h">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[#2b0b2e] px-6 py-10 text-white md:px-12 md:py-14">
        <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#FB7822] opacity-20 blur-3xl" />
        <div className="relative grid gap-10 md:grid-cols-[1fr_1.3fr] md:items-center">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#ffd1e8]/75">For partners</p>
            <h2 id="partners-h" className="mt-3 font-serif text-[2.2rem] leading-[1.02] md:text-5xl">
              Be part of the moments <span className="italic text-[#FA51A2]">people keep.</span>
            </h2>
            <Link href="/partners" className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#2b0b2e] transition hover:bg-[#ffd1e8]">
              Partner with ExpandiaX <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {PARTNERS.map((p) => (
              <Link key={p.title} href="/partners" className="group flex gap-4 rounded-3xl bg-white/[0.07] p-4 transition hover:bg-white/[0.12] sm:block sm:p-5">
                <p.icon size={20} className="mt-1 shrink-0 text-[#FA51A2] sm:mt-0" aria-hidden />
                <span>
                  <span className="block font-serif text-xl sm:mt-4">{p.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-white/60 sm:mt-1.5">{p.body}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The end: two ways in (the app, or right here), and on a computer a code to scan. */
export function FinalCTA({ qr }: { qr: string }) {
  return (
    <section id="get-app" className="relative scroll-mt-10 overflow-hidden bg-[#12041a] px-5 pt-24 text-white md:pt-32" aria-labelledby="end-h">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_0%,#5a1650_0%,transparent_70%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 id="end-h" className="font-serif text-[3rem] leading-[0.98] md:text-[5.4rem]">
            Your world
            <br />
            <span className="bg-gradient-to-r from-[#FA51A2] to-[#FB7822] bg-clip-text italic text-transparent">is waiting.</span>
          </h2>
          <p className="mt-5 max-w-md text-white/70 md:text-lg">Free on iPhone and Android, or right here in your browser. No ads, no subscriptions.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <StoreBadges height={50} />
            <Link href="/start" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold transition hover:bg-white hover:text-[#2b0b2e]">
              Use it in your browser <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
        <div className="hidden justify-end md:flex">
          <div className="w-64 rounded-[28px] bg-white p-5 text-center text-[#2b0b2e] shadow-[0_40px_80px_-30px_rgba(250,81,162,0.5)]">
            <div className="mx-auto w-44" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="mt-3 font-serif text-lg leading-tight">Point your phone&rsquo;s camera here</p>
            <p className="mt-1 text-xs text-[#2b0b2e]/55">Opens the App Store or Google Play</p>
          </div>
        </div>
      </div>

      <footer className="relative mx-auto mt-24 max-w-6xl border-t border-white/10 py-12 text-sm">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/logo-mark-white.svg" alt="" width={24} height={24} />
              <span className="font-serif text-xl">ExpandiaX</span>
            </Link>
            <p className="mt-3 max-w-xs text-white/55">Your world, remembered. Every trip, every concert, festival and match, and the people you shared them with.</p>
            <div className="mt-4 flex gap-4 text-white/70">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Instagram
              </a>
              <a href={TIKTOK_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                TikTok
              </a>
            </div>
          </div>
          <FooterCol title="The app" links={[["iPhone", APP_STORE_URL], ["Android", PLAY_STORE_URL], ["Use it on the web", "/start"], ["Sign in", "/sign-in"]]} />
          <FooterCol title="Explore" links={[["Travellers and places", "/explore"], ["Friends map", "#friends-map"]]} />
          <FooterCol title="ExpandiaX" links={[["For partners", "/partners"], ["Contact", `mailto:${company.supportEmail}`], ["Privacy", "/privacy"], ["Terms", "/terms"]]} />
        </div>
        <p className="mt-12 text-white/35">© {new Date().getFullYear()} ExpandiaX</p>
      </footer>
    </section>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-white/40">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map(([label, href]) => (
          <li key={label}>
            {href.startsWith("/") ? (
              <Link href={href} className="text-white/70 hover:text-white">
                {label}
              </Link>
            ) : (
              <a href={href} className="text-white/70 hover:text-white" {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
