import { redirect } from "next/navigation";

// The questions were previewed here; they're on the homepage now.
export default function FaqPreview() {
  redirect("/#faq");
}
