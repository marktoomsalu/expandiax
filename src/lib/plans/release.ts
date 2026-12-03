import { cache } from "react";
import { cookies } from "next/headers";
import { APP_STORE_ID } from "@/lib/appStore";
import { compareVersions } from "@/lib/appVersion";
import { adminId } from "@/lib/adminAuth";

// Before you go (trip plans, upcoming event pages, Google Maps places)
// comes with app 1.3. The website never shows it before the App Store
// does (memory: release together), except to:
//  - an app that is itself 1.3 or newer (TestFlight builds, then everyone
//    who updated), which says its version in the `xv` cookie
//    (AppVersionCookie), and
//  - admins, to try it on the web.
// Once 1.3 is on the App Store it's on for everyone, web included.

export const PLANS_VERSION = "1.3";
export const APP_VERSION_COOKIE = "xv";

const storeIos = cache(async (): Promise<string | null> => {
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=ee`, { next: { revalidate: 1800 } });
    const d = (await r.json()) as { results?: { version?: string }[] };
    return d.results?.[0]?.version ?? null;
  } catch {
    return null;
  }
});

/** Whether this visitor sees Before you go. */
export const plansOn = cache(async (): Promise<boolean> => {
  const app = cookies().get(APP_VERSION_COOKIE)?.value;
  if (app && /^\d+(\.\d+)*$/.test(app) && compareVersions(app, PLANS_VERSION) >= 0) return true;
  const store = await storeIos();
  if (store && compareVersions(store, PLANS_VERSION) >= 0) return true;
  return !!(await adminId());
});
