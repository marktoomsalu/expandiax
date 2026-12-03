import { Suspense } from "react";
import { UploadQueueWatcher } from "@/components/UploadQueue";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SiteNav } from "@/components/SiteNav";
import { SiteChrome } from "@/components/SiteChrome";
import { NativeStatusBar } from "@/components/NativeStatusBar";
import { NativeShareKey } from "@/components/NativeShareKey";
import { NativeBackButton } from "@/components/NativeBackButton";
import { NativeDeepLinks } from "@/components/NativeDeepLinks";
import { NativeShareIn } from "@/components/NativeShareIn";
import { NativeSplash } from "@/components/NativeSplash";
import { NativeKeyboard } from "@/components/NativeKeyboard";
import { NativeFirstRunRedirect } from "@/components/NativeFirstRunRedirect";
import { PushRegistration } from "@/components/PushRegistration";
import { plansOn } from "@/lib/plans/release";
import { AppVersionCookie } from "@/components/AppVersionCookie";
import { SignedOutPushUnlink } from "@/components/SignedOutPushUnlink";
import { PushPresence } from "@/components/PushPresence";
import { PushAskSheet } from "@/components/PushAskSheet";
import { GlobeTouchListener } from "@/components/touch/GlobeTouchListener";
import { WhatsNew } from "@/components/WhatsNew";
import { UpdatePrompt } from "@/components/UpdatePrompt";
import { ChatTour } from "@/components/chat/ChatTour";
import { ChatBubble } from "@/components/chat/ChatBubble";
import { BadgeWatcher } from "@/components/BadgeCelebration";
import { UsageTracker } from "@/components/UsageTracker";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { jsonLd, siteJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL("https://expandiax.com"),
  title: { default: "ExpandiaX - Your world, remembered.", template: "%s · ExpandiaX" },
  description:
    "Track the countries you have explored, keep the moments that mattered and build a visual journey of every event that made you feel alive.",
  // The link preview (Messenger, WhatsApp, iMessage, X…): the same picture as
  // the invitation links: the logo, "Your world, remembered." and the app on
  // two phones. Pages with their own picture (invitations, profiles, shared
  // memories) still use theirs.
  // (Only the picture here: each page's own title and address come from the page.)
  openGraph: {
    siteName: "ExpandiaX",
    type: "website",
    images: [{ url: "https://expandiax.com/link-preview.jpg", width: 1200, height: 630, alt: "ExpandiaX: Your world, remembered." }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://expandiax.com/link-preview.jpg"],
  },
  // Safari on iPhone offers "Open in the ExpandiaX app" at the top of the site.
  itunes: { appId: "6799725181" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ExpandiaX",
  },
  // Pinterest: proves expandiax.com is ours (claimed website).
  // Bing Webmaster Tools: proves expandiax.com is ours (Bing also feeds ChatGPT search).
  other: { "p:domain_verify": "f182291b27720fa5210f1b73a1c18ef6", "msvalidate.01": "2F18057F7E3B96E4F33964AB29DE301E" },
};

export const viewport: Viewport = {
  themeColor: "#2B0B2E", // matches the header's fixed brand-purple background
  // Required before env(safe-area-inset-*) resolves to anything but 0 on
  // iOS — without it, the header/bottom nav's safe-area padding below was
  // silently a no-op, and the bottom tab bar sat flush against the home
  // indicator instead of clearing it.
  viewportFit: "cover",
  // No zooming in by itself when a text box is tapped (iOS does that for
  // text under 16px), and so no getting stuck zoomed inside the app. Safari
  // still lets people pinch to zoom.
  maximumScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let navUser: { id: string; username: string; joinedAt: string } | null = null;
  let unreadNotifications = 0;
  let plans = false;
  try {
    const supabase = createClient();
    const user = await getAuthUser();
    if (user) {
      const [{ data: profile }, { count }] = await Promise.all([
        supabase.from("profiles").select("username, created_at").eq("id", user.id).single(),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("read", false),
        // "Active today" for the dashboard: the day only, once a day (migration 085).
        supabase.rpc("note_active_day").then(() => null, () => null),
      ]);
      if (profile) navUser = { id: user.id, username: profile.username, joinedAt: profile.created_at };
      unreadNotifications = count ?? 0;
      plans = await plansOn();
    }
  } catch {
    // Supabase not configured yet — render the logged-out shell.
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        {/* Who ExpandiaX is, for search engines and AI assistants (lib/seo). */}
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(siteJsonLd())} />
        <ThemeProvider>
          <NativeSplash />
          <NativeStatusBar />
          <NativeShareKey />
          <NativeBackButton />
          <NativeDeepLinks />
          <NativeShareIn />
          <NativeKeyboard />
          <NativeFirstRunRedirect isLoggedIn={!!navUser} />
          {navUser && <PushRegistration userId={navUser.id} />}
          <AppVersionCookie />
          {!navUser && <SignedOutPushUnlink />}
          {navUser && <PushPresence userId={navUser.id} />}
          {navUser && <PushAskSheet />}
          {navUser && <UploadQueueWatcher userId={navUser.id} />}
          {/* Before the World Connect card: "What's new" goes first. Both wait for 1.1 on the App Store. */}
          {navUser && <WhatsNew joinedAt={navUser.joinedAt} />}
          {navUser && <UpdatePrompt />}
          {navUser && <GlobeTouchListener joinedAt={navUser.joinedAt} />}
          {/* After the World Connect card: the chat tour, pointing at the bubble. */}
          {navUser && <ChatTour joinedAt={navUser.joinedAt} />}
          {navUser && <ChatBubble me={navUser.id} />}
          {/* A new badge gets its own moment, on whichever page it was earned. */}
          {navUser && <BadgeWatcher />}
          {/* Anonymous totals for the dashboard: which pages, how long (migration 086). */}
          {navUser && (
            <Suspense fallback={null}>
              <UsageTracker />
            </Suspense>
          )}
          <SiteNav user={navUser} unreadNotifications={unreadNotifications} plans={plans} />
          <SiteChrome>{children}</SiteChrome>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
