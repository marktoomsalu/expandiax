"use client";

import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { FcmToken } from "@/lib/fcmToken";
import { isNativePlatform } from "@/lib/capacitor";

// This phone's push token, kept on the phone, so signing out can take it off
// the account: a signed-out phone gets no one's own notifications, only the
// general ones meant for everyone (migration 091).

const KEY = "xp-push-token";

export function rememberPushToken(token: string) {
  try {
    localStorage.setItem(KEY, token);
  } catch {}
}

function remembered(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** This phone's current token, asked from the system (only once notifications are allowed). */
async function currentToken(): Promise<string | null> {
  if (!isNativePlatform()) return null;
  const perm = await PushNotifications.checkPermissions().catch(() => null);
  if (perm?.receive !== "granted") return null;
  if (Capacitor.getPlatform() === "ios") {
    try {
      return (await FcmToken.getToken()).token;
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    const done = setTimeout(() => resolve(null), 5000);
    void PushNotifications.addListener("registration", (t) => {
      clearTimeout(done);
      resolve(t.value);
    });
    void PushNotifications.register();
  });
}

/**
 * Signing out: this phone stops getting the account's notifications (likes,
 * chats, "were you there too?"), but keeps general ones for everyone, like a
 * new version (migration 091).
 */
export async function forgetThisPhone() {
  if (!isNativePlatform()) return;
  const token = remembered() ?? (await currentToken());
  if (token) await fetch("/api/push/forget", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => {});
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/**
 * A phone that is signed out but still linked to an account (signed out
 * before this fix): unlink it from the account (it keeps general
 * announcements). Once per app start.
 */
export async function unlinkSignedOutPhone() {
  if (!isNativePlatform()) return;
  try {
    if (sessionStorage.getItem(KEY + "-checked")) return;
    sessionStorage.setItem(KEY + "-checked", "1");
  } catch {}
  const token = remembered() ?? (await currentToken());
  if (!token) return;
  await fetch("/api/push/forget", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => {});
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
