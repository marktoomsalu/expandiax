import { redirect } from "next/navigation";

// The new homepage was previewed here; it's the real homepage now.
export default function PreviewHome() {
  redirect("/");
}
