"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A wide, minimal V at the bottom of the screen, through the whole story:
 * one tap and the next part ([data-slide]) comes up, its title in the
 * middle of the screen. Gone after the last part.
 */
export function SlideCue() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      setShow(!!nextSlide());
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);

  function go() {
    const next = nextSlide();
    if (!next) return;
    // Phones: under the floating bar. Computers: the part fills the screen, its title centred.
    const offset = window.innerWidth < 768 ? 76 : 0;
    window.scrollTo({ top: window.scrollY + next.getBoundingClientRect().top - offset, behavior: "smooth" });
  }

  return (
    <button
      type="button"
      aria-label="Next"
      onClick={go}
      className={cn(
        "fixed bottom-5 left-1/2 z-40 -translate-x-1/2 p-3 text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-opacity duration-300 hover:text-white",
        show ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      <svg width="40" height="18" viewBox="0 0 40 18" fill="none" aria-hidden className="motion-safe:animate-[cue_2.2s_ease-in-out_infinite]">
        <path d="M3 3 L20 15 L37 3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <style>{`@keyframes cue{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}`}</style>
    </button>
  );
}

/** The next part below the one on screen, among those shown on this screen size. */
function nextSlide(): HTMLElement | null {
  const slides = [...document.querySelectorAll<HTMLElement>("[data-slide]")].filter((el) => el.getClientRects().length > 0);
  if (!slides.length) return null;
  // Only within the story: not before it, and not once the last part has arrived.
  if (slides[0].getBoundingClientRect().top > 10) return null;
  return slides.find((el) => el.getBoundingClientRect().top > 120) ?? null;
}
