"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot } from "lucide-react";

export type ConnectedApp = { clientId: string; name: string; lastUsed: string | null };

/** Settings: AI apps (ChatGPT, Claude) that can read this account, each with Disconnect. */
export function ConnectedApps({ apps }: { apps: ConnectedApp[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  async function disconnect(clientId: string) {
    setBusy(clientId);
    await fetch("/api/connected-apps", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId }) }).catch(() => {});
    setBusy(null);
    router.refresh();
  }
  return (
    <ul className="mt-3 space-y-2">
      {apps.map((a) => (
        <li key={a.clientId} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Bot size={18} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{a.name}</span>
            <span className="block text-xs text-muted">Can read your world{a.lastUsed ? ` · last used ${new Date(a.lastUsed).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}</span>
          </span>
          <button type="button" onClick={() => void disconnect(a.clientId)} disabled={busy === a.clientId} className="btn-ghost !py-1.5 text-sm">
            {busy === a.clientId ? "…" : "Disconnect"}
          </button>
        </li>
      ))}
    </ul>
  );
}
