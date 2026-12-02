"use client";

import { useSyncExternalStore } from "react";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appStore";

const noSubscribe = () => () => {};

// Where "Get the app" goes: straight to the store on a phone; on a computer,
// down to the QR code and badges (a computer can't install it). Before the
// page's script runs it's /get, which does the same on the server.
function target(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return APP_STORE_URL;
  if (/Android/.test(ua)) return PLAY_STORE_URL;
  return "#get-app";
}

export function GetAppButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const href = useSyncExternalStore(noSubscribe, target, () => "/get");
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
