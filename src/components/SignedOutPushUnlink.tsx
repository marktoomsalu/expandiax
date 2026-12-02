"use client";

import { useEffect } from "react";
import { unlinkSignedOutPhone } from "@/lib/pushDevice";

/** Signed out in the app: make sure this phone gets no one's notifications. */
export function SignedOutPushUnlink() {
  useEffect(() => {
    void unlinkSignedOutPhone();
  }, []);
  return null;
}
