"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { createClient } from "@/lib/supabase/client";
import { isNativePlatform } from "@/lib/capacitor";
import { FcmToken } from "@/lib/fcmToken";
import { openChat } from "@/lib/chat";
import { noteAppDevice } from "@/lib/appDevice";
import { rememberPushToken } from "@/lib/pushDevice";

export function PushRegistration({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!isNativePlatform()) return;
    const supabase = createClient();

    const registrationListener = PushNotifications.addListener("registration", async (token) => {
      const platform = Capacitor.getPlatform() as "ios" | "android";
      // iOS: the plugin's own token is the raw APNs token, which Firebase's
      // Admin SDK can't send to directly — fetch the real FCM token that
      // Firebase's iOS SDK derives from it instead (see AppDelegate.swift).
      let value = token.value;
      if (platform === "ios") {
        try {
          value = (await FcmToken.getToken()).token;
        } catch {
          return; // FCM token isn't ready yet — nothing to store.
        }
      }
      // With the phone's time zone, for quiet hours (migration 068; without it if that isn't there yet).
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      const { error } = await supabase.from("device_tokens").upsert({ user_id: userId, token: value, platform, timezone }, { onConflict: "token" });
      if (error) {
        const { error: again } = await supabase.from("device_tokens").upsert({ user_id: userId, token: value, platform }, { onConflict: "token" });
        // The phone was signed out before (its token kept, with no account: migration 091),
        // which the app can't take over itself: the server links it back.
        if (again) await fetch("/api/push/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: value, platform, timezone }) }).catch(() => {});
      }
      // Kept on the phone too, so signing out can unlink it (lib/pushDevice).
      rememberPushToken(value);
      void noteAppDevice(userId, "granted");
    });
    // Tapping a notification opens what it's about (the link /api/push/send adds).
    const tapListener = PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const data = notification.data as { link?: string; campaignId?: string; logId?: string } | undefined;
      const link = data?.link;
      // Count the open: an announcement's open rate, and "seen", so the next like may buzz again.
      if (data?.campaignId || data?.logId) {
        void fetch("/api/push/opened", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId: data.campaignId, logId: data.logId }) }).catch(() => {});
      }
      // A chat message opens that chat right where you are, over the page.
      const chatId = link?.match(/[?&]chat=([0-9a-f-]{36})/)?.[1];
      if (chatId) {
        openChat({ view: "conversation", conversationId: chatId });
        return;
      }
      router.push(link && link.startsWith("/") ? link : "/notifications");
    });
    const errorListener = PushNotifications.addListener("registrationError", () => {
      // Graceful degradation — push just won't work for this device.
    });

    // Only once they've said yes. iPhone's question itself comes at a good
    // moment, after our own explanation (PushAskSheet, lib/pushAsk).
    PushNotifications.checkPermissions()
      .then((result) => {
        if (result.receive === "granted") PushNotifications.register();
      })
      .catch(() => {});
    // That this person uses the app, and whether notifications are on (the dashboard's yes-rate).
    void noteAppDevice(userId);

    return () => {
      registrationListener.then((l) => l.remove());
      errorListener.then((l) => l.remove());
      tapListener.then((l) => l.remove());
    };
  }, [userId, router]);

  return null;
}
