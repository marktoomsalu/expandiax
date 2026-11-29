import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

// Share to ExpandiaX on Android (android/.../ShareInPlugin.java, from 1.3):
// photos and videos shared from the gallery wait in the app, and /share-in
// picks the trip for them, like the iPhone's own share sheet. The phone makes
// each one ready (no location, photos at most 2560 px) and sends it to the
// upload address /api/share/uploads gives.

/** One shared photo or video: when (UTC), its day where it was taken, and where. */
export type SharedIn = { id: string; kind: "image" | "video"; t?: string; d?: string; la?: number; ln?: number };

interface ShareInNative {
  has(): Promise<{ waiting: boolean }>;
  pending(): Promise<{ items: SharedIn[] }>;
  images(o: { ids: string[]; size?: number }): Promise<{ images: Record<string, string> }>;
  upload(o: { id: string; url: string }): Promise<{ ok: boolean }>;
  clear(): Promise<void>;
  back(): Promise<void>;
  addListener(event: "shared", fn: () => void): Promise<PluginListenerHandle>;
}

export const ShareIn = registerPlugin<ShareInNative>("ShareIn");

export const canShareIn = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("ShareIn");
