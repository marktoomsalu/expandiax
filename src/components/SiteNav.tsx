"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Bell, Compass, Globe2, Plane, Plus, Rss, Sparkles, Ticket, UserRound } from "lucide-react";
import { canScanPhotos } from "@/lib/photoScan";
import { fromPhotosSeen } from "@/lib/memoryFinder";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";
import { tapLight } from "@/lib/haptics";
import { AddCountrySheet, type AddCountrySheetHandle } from "./AddCountrySheet";
import { WorldConnectButton } from "./touch/WorldConnectButton";

type NavUser = { username: string } | null;

function Wordmark({ linked }: { linked: boolean }) {
  const image = <Image src="/wordmark.svg" alt="ExpandiaX" width={1780} height={522} priority className="h-6 w-auto" />;
  if (!linked) return <span className="flex items-center">{image}</span>;
  return (
    <Link href="/" className="flex items-center">
      {image}
    </Link>
  );
}

export function SiteNav({ user, unreadNotifications = 0, plans = false }: { user: NavUser; unreadNotifications?: number; plans?: boolean }) {
  const path = usePathname();
  // Opening Notifications reads them all: the count goes at once (and comes
  // back only with a newer count from the server).
  const [unread, setUnread] = useState(unreadNotifications);
  useEffect(() => setUnread(unreadNotifications), [unreadNotifications]);
  useEffect(() => {
    const read = () => setUnread(0);
    window.addEventListener("expandiax:notifications-read", read);
    return () => window.removeEventListener("expandiax:notifications-read", read);
  }, []);
  const shownUnread = path === "/notifications" ? 0 : unread;
  const [addOpen, setAddOpen] = useState(false);
  // "Discover my world" (iPhone app with the scanner): its row in the add menu, marked new until first opened.
  const [fromPhotos, setFromPhotos] = useState<null | { fresh: boolean }>(null);
  useEffect(() => {
    if (addOpen) setFromPhotos(canScanPhotos() ? { fresh: !fromPhotosSeen() } : null);
  }, [addOpen]);
  const addCountry = useRef<AddCountrySheetHandle>(null);
  const active = (href: string) =>
    href === "/" ? path === "/" : path === href || path.startsWith(href + "/");

  // Typing anywhere (a field has focus): the bottom bar steps aside.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      (t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes(t.type))) &&
      // Still on the page: a field taken away while focused (a sheet closing, a refresh after following
      // someone) says nothing on iPhone, and the bar would stay hidden. So: still there, and visible
      // (a closed sheet can keep its field, hidden).
      t.isConnected &&
      t.getClientRects().length > 0;
    const check = () => setTyping(isField(document.activeElement));
    const on = (e: FocusEvent) => isField(e.target) && setTyping(true);
    const off = () => setTimeout(check, 0);
    // Looked at again after any tap (once what it did has settled) and when the keyboard goes away.
    const afterTap = () => {
      setTimeout(check, 50);
      setTimeout(check, 700);
    };
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    document.addEventListener("click", afterTap, true);
    window.visualViewport?.addEventListener("resize", check);
    return () => {
      document.removeEventListener("focusin", on);
      document.removeEventListener("focusout", off);
      document.removeEventListener("click", afterTap, true);
      window.visualViewport?.removeEventListener("resize", check);
    };
  }, []);
  // A new page: whatever had focus on the last one is gone.
  useEffect(() => {
    const t = setTimeout(() => {
      const el = document.activeElement;
      setTyping(
        !!el &&
          el.isConnected &&
          el.getClientRects().length > 0 &&
          (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes(el.type)))
      );
    }, 100);
    return () => clearTimeout(t);
  }, [path]);

  // /start is a full-screen, immersive flow with no site chrome at all
  // until there's an account to actually navigate around with — see
  // SiteChrome.tsx, which hides the page-end footer the same way.
  // The homepage has its own floating nav (components/home2/Sections PillNav).
  if (path === "/" || path === "/start" || path === "/touch" || path === "/share-in" || path.startsWith("/wrapped") || path.startsWith("/preview")) return null;

  // Creating an account is the end of the start flow: nothing in the chrome
  // should lead away from it by accident — no tab bar, no logo link, no
  // "back to start" (Home and the logo would restart the flow from zero).
  const signingUp = path === "/sign-up";
  // While editing (a trip, an event) or typing anywhere, the bottom bar steps
  // aside: more room, and nothing between you and the keyboard.
  const editing = /\/edit$/.test(path) || path === "/events/new";
  // Setting up the profile (step 2 of 2): its own Continue at the bottom, no tab bar over it.
  const hideBar = signingUp || path === "/onboarding" || editing || typing;

  const leftLinks = [
    { href: "/feed", label: "Feed", icon: Rss },
    { href: "/my-world", label: "Countries", icon: Globe2 },
  ];
  const rightLinks = [
    { href: "/events", label: "Events", icon: Ticket },
    { href: `/u/${user?.username}`, label: "Profile", icon: UserRound },
  ];
  const guestLinks = [{ href: "/explore", label: "Explore", icon: Compass }];

  return (
    <>
      {user && <AddCountrySheet ref={addCountry} />}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-purple pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-shell items-center justify-between px-5">
          <Wordmark linked={!signingUp} />
          {/* 44pt tap targets (Apple's minimum) — the icons stay small. */}
          <div className="-mr-1.5 flex items-center gap-1.5">
            {user && <WorldConnectButton />}
            {user && (
              <Link href="/notifications" prefetch aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center text-white/70 hover:text-white">
                <Bell size={21} />
                {shownUnread > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold text-white">
                    {shownUnread > 9 ? "9+" : shownUnread}
                  </span>
                )}
              </Link>
            )}
            <ThemeToggle variant="onPurple" />
            {!user && (
              <>
                <Link href="/sign-in" className="px-2 py-3 font-sans text-sm text-white/70 hover:text-white">
                  Sign in
                </Link>
                {!signingUp && (
                  <Link href="/start" className="btn-accent !py-2 !px-4 text-sm font-semibold">
                    <span className="sm:hidden">Start</span>
                    <span className="hidden sm:inline">Start my journey</span>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* App-style bottom tab bar — primary navigation at every screen size.
          Floating pill, inset from the screen edges with its own bottom
          gap (rather than a full-width bar flush to the edges), so the
          safe-area clearance lives in that gap instead of as internal
          padding within the bar. */}
      {/* Soft frosted strip behind the pill — otherwise whatever's
          scrolled underneath peeks through the gap around it crisp and
          unsoftened, which reads as a gap in the UI rather than a
          deliberate float. Height matches the pill's own height (bottom
          gap + ~one NavLink's worth) so the fade sits entirely below the
          bar, never bleeding into content above it. pointer-events-none:
          purely decorative, must never block taps on the real content
          showing through it. */}
      {!hideBar && (
        <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(4rem+env(safe-area-inset-bottom))] backdrop-blur-sm [background:linear-gradient(to_top,rgb(var(--canvas)/0.45)_0%,rgb(var(--canvas)/0.32)_25%,rgb(var(--canvas)/0.18)_50%,rgb(var(--canvas)/0.07)_75%,transparent_100%)]"
      />
      <nav
        aria-label="Main"
        className="fixed inset-x-4 bottom-[calc(0.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-full border border-white/10 bg-brand-purple/95 shadow-lg shadow-black/30 backdrop-blur"
      >
        {user ? (
          <div className="relative flex items-stretch justify-around px-2">
            {leftLinks.map((l) => (
              <NavLink key={l.href} href={l.href} label={l.label} Icon={l.icon} isActive={active(l.href)} />
            ))}

            <div className="relative flex flex-1 items-center justify-center">
              {addOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setAddOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div
                    role="menu"
                    className={cn("absolute bottom-full z-50 mb-4 overflow-hidden rounded-card border border-line bg-surface shadow-xl", fromPhotos ? "w-72" : "w-48")}
                  >
                    {/* Opens the search right here, keyboard up, rather than scrolling My World. */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        addCountry.current?.open();
                        setAddOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-raised"
                    >
                      <Globe2 size={16} className="text-accent" /> Add a country
                    </button>
                    <div className="h-px bg-line" aria-hidden />
                    <Link
                      href="/events/new"
                      role="menuitem"
                      onClick={() => setAddOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-raised"
                    >
                      <Ticket size={16} className="text-accent" /> Add an event
                    </Link>
                    {plans && (
                      <>
                        <div className="h-px bg-line" aria-hidden />
                        <Link href="/plans/new" role="menuitem" onClick={() => setAddOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-raised">
                          <Plane size={16} className="text-accent" /> Plan a trip or event
                        </Link>
                      </>
                    )}
                    {fromPhotos && (
                      <>
                        <div className="h-px bg-line" aria-hidden />
                        <Link
                          href="/my-world/find-trips"
                          role="menuitem"
                          onClick={() => setAddOpen(false)}
                          className="flex items-center gap-3 bg-accent-soft/60 px-4 py-3 hover:bg-accent-soft"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fa51a2] to-[#fb7822] text-white">
                            <Sparkles size={15} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">Discover my world</span>
                            <span className="block text-xs text-muted">Automatic memory finder: trips and concerts from your photos</span>
                          </span>
                          {fromPhotos.fresh && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">New</span>}
                        </Link>
                      </>
                    )}
                  </div>
                </>
              )}
              <button
                type="button"
                aria-label="Add"
                aria-expanded={addOpen}
                onClick={() => {
                  tapLight();
                  setAddOpen((o) => !o);
                }}
                className="absolute -top-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 transition-transform hover:scale-105"
              >
                <Plus size={26} strokeWidth={2.25} />
              </button>
            </div>

            {rightLinks.map((l) => (
              <NavLink key={l.href} href={l.href} label={l.label} Icon={l.icon} isActive={active(l.href)} />
            ))}
          </div>
        ) : (
          <div className="flex items-stretch justify-around px-2">
            {[{ href: "/", label: "Home", icon: Compass }, ...guestLinks].map((l) => (
              <NavLink key={l.href} href={l.href} label={l.label} Icon={l.icon} isActive={active(l.href)} />
            ))}
          </div>
        )}
      </nav>
        </>
      )}
    </>
  );
}

function NavLink({
  href,
  label,
  Icon,
  isActive,
}: {
  href: string;
  label: string;
  Icon: typeof Compass;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      // The whole page is fetched while the tab bar is on screen, so a tap shows it at once.
      prefetch
      aria-current={isActive ? "page" : undefined}
      onClick={() => {
        if (!isActive) tapLight();
      }}
      className={cn(
        "flex flex-1 flex-col items-center gap-1 py-2.5 font-sans text-[0.6875rem] transition-colors",
        isActive ? "text-accent" : "text-white/55 hover:text-white/85"
      )}
    >
      <Icon size={20} strokeWidth={isActive ? 2.25 : 1.75} />
      {label}
    </Link>
  );
}
