"use client";

import { useEffect } from "react";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { createClient } from "@/lib/supabase/client";
import { isNativePlatform, NATIVE_APP_SCHEME } from "@/lib/capacitor";

export function NativeDeepLinks() {
  useEffect(() => {
    if (!isNativePlatform()) return;

    const listener = App.addListener("appUrlOpen", async ({ url }) => {
      // OAuth (Google) redirects here via our own URL scheme instead of an
      // https URL — see GoogleSignInButton.tsx. There's no server round trip
      // for a custom-scheme URL, so the code has to be exchanged client-side
      // using the PKCE verifier signInWithOAuth already stashed before it
      // opened the in-app browser.
      if (url.startsWith(`${NATIVE_APP_SCHEME}://auth/callback`)) {
        const params = new URL(url).searchParams;
        const code = params.get("code");
        const next = params.get("next") ?? "/onboarding";
        await Browser.close().catch(() => {});
        if (code) {
          const supabase = createClient();
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          window.location.href = error ? "/sign-in" : next;
        } else {
          window.location.href = "/sign-in";
        }
        return;
      }

      // Back from a page opened in the browser sheet (Google Maps places:
      // /api/google/callback): close the sheet and open that page here.
      if (url.startsWith(`${NATIVE_APP_SCHEME}://open`)) {
        const path = new URL(url).searchParams.get("path") ?? "/";
        await Browser.close().catch(() => {});
        window.location.href = path.startsWith("/") && !path.startsWith("//") ? path : "/";
        return;
      }

      // Universal Links (email confirm/reset, shared links, etc.) — these
      // are ordinary https URLs already pointing at expandiax.com, so just
      // navigate the existing WebView there.
      window.location.href = url;
    });

    // A Home Screen widget tapped while the app was closed: the app starts on
    // its usual page, so go where the widget pointed (it marks its links
    // ?from=widget). While running, the listener above already does this.
    App.getLaunchUrl()
      .then((launch) => {
        const url = launch?.url;
        if (!url || !url.includes("from=widget")) return;
        const target = new URL(url);
        if (target.origin !== window.location.origin) return;
        if (target.pathname + target.search !== window.location.pathname + window.location.search) window.location.href = target.pathname + target.search;
      })
      .catch(() => {});

    return () => {
      listener.then((l) => l.remove());
    };
  }, []);

  return null;
}
