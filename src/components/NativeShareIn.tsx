"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { canShareIn, ShareIn } from "@/lib/shareIn";

/**
 * Android (1.3 on): photos shared to ExpandiaX from the gallery open the
 * "which trip?" screen, whether the app was closed (it starts with them) or
 * already open (they arrive while it runs).
 */
export function NativeShareIn() {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!canShareIn()) return;
    const open = () => {
      if (!window.location.pathname.startsWith("/share-in")) router.push("/share-in");
    };
    void ShareIn.has()
      .then(({ waiting }) => {
        if (waiting) open();
      })
      .catch(() => {});
    const listener = ShareIn.addListener("shared", () => {
      if (window.location.pathname.startsWith("/share-in")) window.dispatchEvent(new Event("expandiax:shared-in"));
      else open();
    });
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [router, path === "/share-in"]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
