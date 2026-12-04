"use client";

import { useEffect, useState } from "react";
import { App } from "@capacitor/app";
import { motion } from "framer-motion";
import { isNativePlatform } from "@/lib/capacitor";
import { compareVersions } from "@/lib/appVersion";
import { holdSplash } from "@/lib/splash";
import { ColdOpenStep } from "./ColdOpenStep";
import { Constellation } from "./Constellation";

// The constellation comes with app 1.3. Until 1.3 is on the App Store,
// older apps and the website keep the globe (the website is never ahead
// of the iPhone release); TestFlight 1.3 builds get it straight away.
const CONSTELLATION_VERSION = "1.3";

function useConstellation(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let done = false;
    const decide = (v: boolean) => {
      if (!done) {
        done = true;
        setOn(v);
      }
    };
    if (isNativePlatform()) {
      App.getInfo()
        .then(({ version }) => (compareVersions(version, CONSTELLATION_VERSION) >= 0 ? decide(true) : storeHasIt().then(decide)))
        .catch(() => decide(false));
    } else storeHasIt().then(decide);
    // Never keep the first screen waiting.
    const t = setTimeout(() => decide(false), 2500);
    return () => clearTimeout(t);
  }, []);
  return on;
}

async function storeHasIt(): Promise<boolean> {
  try {
    const d = (await (await fetch("/api/app-version")).json()) as { ios?: string | null };
    return !!d.ios && compareVersions(d.ios, CONSTELLATION_VERSION) >= 0;
  } catch {
    return false;
  }
}

/** The first screen: the constellation you draw (1.3), or the turning globe before it. */
export function ColdOpen({ onStart, leaving, onGlobeReady }: { onStart: () => void; leaving: boolean; onGlobeReady?: () => void }) {
  const on = useConstellation();
  // The launch screen stays until we know which first screen it is.
  const [release] = useState(() => (typeof window === "undefined" ? () => {} : holdSplash()));
  useEffect(() => {
    if (on === null) return;
    // The globe holds the launch screen itself until it's drawn.
    release();
    if (on) onGlobeReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  if (on === null) return <div className="min-h-[100dvh] bg-brand-purple" />;
  if (!on) return <ColdOpenStep onStart={onStart} leaving={leaving} onGlobeReady={onGlobeReady} />;
  return (
    <motion.div className="fixed inset-0" animate={{ opacity: leaving ? 0 : 1, scale: leaving ? 1.04 : 1 }} transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}>
      <Constellation onStart={onStart} />
    </motion.div>
  );
}
