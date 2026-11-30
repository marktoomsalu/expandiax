import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check, Lock, X } from "lucide-react";
import { getAuthUser } from "@/lib/supabase/server";
import { describeRedirect, findClient, MCP_RESOURCE, redirectAllowed, SCOPES } from "@/lib/oauth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Connect an app", robots: { index: false } };

type Params = Record<string, string | undefined>;

/** A known AI app's own name, from where it sends people back to. */
function appName(host: string, registered: string | null): string {
  if (/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/.test(host)) return "ChatGPT";
  if (/(^|\.)claude\.ai$|(^|\.)claude\.com$/.test(host)) return "Claude";
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return registered ? `${registered} (on this computer)` : "An app on this computer";
  return registered ?? host;
}

function Problem({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="font-serif text-3xl">This link doesn&apos;t work</h1>
      <p className="mt-3 text-muted">{text}</p>
    </div>
  );
}

/**
 * OAuth consent: an AI app (ChatGPT, Claude) asks to see this person's
 * ExpandiaX. Signed out: sign in first and come back. Read-only, and it says so.
 */
export default async function AuthorizePage({ searchParams }: { searchParams: Params }) {
  const p = searchParams;
  if (p.response_type !== "code") return <Problem text="The app asked in a way ExpandiaX doesn't support." />;
  if (!p.client_id || !p.redirect_uri) return <Problem text="The app didn't say who it is." />;
  if (!p.code_challenge || p.code_challenge_method !== "S256") return <Problem text="The app needs to use a secure sign-in (PKCE)." />;
  if (p.resource && p.resource.replace(/\/$/, "") !== MCP_RESOURCE) return <Problem text="The app asked for something ExpandiaX doesn't have." />;
  const client = await findClient(p.client_id);
  if (!client) return <Problem text="ExpandiaX doesn't know this app. Try connecting again from it." />;
  // Never send anyone to an address the app didn't register.
  if (!redirectAllowed(p.redirect_uri, client.redirect_uris)) return <Problem text="The app's return address doesn't match. Try connecting again from it." />;

  const user = await getAuthUser();
  if (!user) {
    const here = `/oauth/authorize?${new URLSearchParams(p as Record<string, string>).toString()}`;
    redirect(`/sign-in?next=${encodeURIComponent(here)}`);
  }

  const host = describeRedirect(p.redirect_uri);
  const name = appName(host, client.name);
  const scope = (p.scope ?? SCOPES[0]).split(" ").filter((s) => SCOPES.includes(s)).join(" ") || SCOPES[0];
  const hidden = { ...p, scope };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Connect an app</p>
        <h1 className="mt-3 font-serif text-3xl leading-tight">
          Let <span className="italic">{name}</span> see your world?
        </h1>
        <p className="mt-2 text-sm text-muted">
          You&apos;ll go back to <span className="font-medium text-ink">{host}</span> after this.
        </p>

        <p className="mt-6 text-sm font-semibold">{name} will be able to read</p>
        <ul className="mt-2 space-y-2 text-sm">
          {[
            "The countries you've been to, and your trips and their places",
            "Your events: concerts, festivals and matches",
            "Your year in numbers, and today's memory",
            "Where your friends have been (only what they share)",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-5 flex gap-2.5 text-sm text-muted">
          <Lock size={16} className="mt-0.5 shrink-0" aria-hidden />
          It can&apos;t change anything, post, message anyone or see your photos. You can disconnect it any time.
        </p>

        <form method="post" action="/oauth/authorize/decision" className="mt-7 space-y-2.5">
          {Object.entries(hidden).map(([k, v]) => (v === undefined ? null : <input key={k} type="hidden" name={k} value={v} />))}
          <button type="submit" name="decision" value="allow" className="btn-accent w-full py-3.5 text-base">
            Allow
          </button>
          <button type="submit" name="decision" value="deny" className="flex w-full items-center justify-center gap-1.5 rounded-full py-3 text-muted">
            <X size={16} aria-hidden /> Not now
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-xs text-muted">Signed in to ExpandiaX as {user.email ?? "you"}.</p>
    </div>
  );
}
