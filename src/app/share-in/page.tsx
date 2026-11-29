import type { Metadata } from "next";
import { ShareInScreen } from "./ShareInScreen";

// Share to ExpandiaX in the Android app: photos shared from the gallery land here.
export const metadata: Metadata = { title: "Add to ExpandiaX", robots: { index: false } };

export default function ShareInPage() {
  return <ShareInScreen />;
}
