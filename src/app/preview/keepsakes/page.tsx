import type { Metadata } from "next";
import { KeepsakesPreview } from "@/components/keepsakes/KeepsakesPreview";

export const metadata: Metadata = { title: "Keepsakes preview", robots: { index: false, follow: false } };

// Design preview: Keepsakes, made from example memories. No checkout.
export default function Page() {
  return <KeepsakesPreview />;
}
