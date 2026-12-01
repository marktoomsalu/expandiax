import { NextRequest, NextResponse } from "next/server";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appStore";

// expandiax.com/get: one link (and one QR code) for everyone. iPhones go to
// the App Store, Android phones to Google Play, anything else to the homepage.
export function GET(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  const to = /iPhone|iPad|iPod/.test(ua) ? APP_STORE_URL : /Android/.test(ua) ? PLAY_STORE_URL : new URL("/#get-app", request.url).toString();
  return NextResponse.redirect(to, 302);
}
