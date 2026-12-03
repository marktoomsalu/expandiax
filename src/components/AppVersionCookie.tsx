"use client";

import { useEffect } from "react";
import { App } from "@capacitor/app";
import { isNativePlatform } from "@/lib/capacitor";
import { compareVersions } from "@/lib/appVersion";

// Same as PLANS_VERSION (lib/plans/release, a server module).
const NEWEST_GATED = "1.4";

/**
 * In the app: tells the website which app version this is (the `xv`
 * cookie), so features that come with a new version show in that version
 * only, TestFlight included (lib/plans/release). An app new enough for
 * them reloads once when it first says so, so they appear straight away.
 */
export function AppVersionCookie() {
  useEffect(() => {
    if (!isNativePlatform()) return;
    App.getInfo()
      .then(({ version }) => {
        if (!/^\d+(\.\d+)*$/.test(version)) return;
        const had = document.cookie.match(/(?:^|; )xv=([^;]+)/)?.[1];
        if (had === version) return;
        document.cookie = `xv=${version}; max-age=${365 * 86400}; path=/; samesite=lax; secure`;
        if (compareVersions(version, NEWEST_GATED) >= 0) window.location.reload();
      })
      .catch(() => {});
  }, []);
  return null;
}
