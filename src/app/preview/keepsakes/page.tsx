import type { Metadata } from "next";
import { KeepsakesPreview } from "@/components/keepsakes/KeepsakesPreview";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { loadKeepsakes } from "@/lib/keepsakesData";

export const metadata: Metadata = { title: "Keepsakes preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Design preview: Keepsakes. Signed in, they're made from your own memories
// (only you see them); otherwise from an example person's. No checkout.
export default async function Page() {
  const user = await getAuthUser();
  const own = user ? await loadKeepsakes(createClient(), user.id).catch(() => null) : null;
  return <KeepsakesPreview own={own} />;
}
