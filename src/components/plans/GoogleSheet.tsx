"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Browser } from "@capacitor/browser";
import { Check, Loader2, Sparkles, Upload, X } from "lucide-react";
import { isNativePlatform } from "@/lib/capacitor";
import type { GoogleListOffer } from "@/lib/plans/importPlaces";
import { cn } from "@/lib/utils";
import { addPlaces } from "./AddToPlan";

export function GoogleMapsPin({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Z" fill="#EA4335" />
      <path d="M12 2a7 7 0 0 0-5.3 2.4L12 9.7V2Z" fill="#4285F4" />
      <path d="M6.7 4.4A7 7 0 0 0 5 9c0 1.3.4 2.7 1 4.1L12 9.7 6.7 4.4Z" fill="#FBBC04" />
      <path d="M6 13.1C7.9 17.4 12 22 12 22l2.6-3.2L12 9.7 6 13.1Z" fill="#34A853" />
      <circle cx="12" cy="9" r="2.6" fill="#fff" />
    </svg>
  );
}

type Status = { status: "pending" | "ready" | "failed" | null; places: number; connectable: boolean };

/**
 * Google Maps places for this trip: once they're in (connected to Google,
 * or a Takeout file uploaded), their lists with the places in this
 * country, to tick and add; before that, the two ways to bring them in.
 */
const RESULT_NOTE: Record<string, string> = {
  declined: "You didn't allow access on Google's screen, so nothing was brought in.",
  failed: "Google didn't send your places that time. Try again, or upload a Google Takeout file.",
  expired: "That took too long. Try connecting again.",
};

export function GoogleSheet({ planId, countryName, result, onClose, onAdded }: { planId: string; countryName: string; result?: string; onClose: () => void; onAdded: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [lists, setLists] = useState<GoogleListOffer[] | null>(null);
  const [unchecked, setUnchecked] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(result ? (RESULT_NOTE[result] ?? null) : null);
  const [done, setDone] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const loadLists = useCallback(async () => {
    setBusy("lists");
    const r = await fetch(`/api/plans/${planId}/google`).then((x) => x.json()).catch(() => null);
    setBusy(null);
    if (!r?.lists) return;
    setLists(r.lists);
    setUnchecked(r.unchecked ?? 0);
    // Every list with places here starts ticked.
    setPicked(new Set((r.lists as GoogleListOffer[]).filter((l) => l.places.length).map((l) => l.name)));
  }, [planId]);

  const loadStatus = useCallback(async () => {
    const s = (await fetch("/api/google/status").then((x) => x.json()).catch(() => null)) as Status | null;
    setStatus(s);
    if (s && s.places > 0) void loadLists();
    return s;
  }, [loadLists]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // While Google prepares the copy, look again every 15 seconds.
  useEffect(() => {
    if (status?.status !== "pending") return;
    const t = setInterval(() => void loadStatus(), 15_000);
    return () => clearInterval(t);
  }, [status?.status, loadStatus]);

  async function connect() {
    setBusy("connect");
    const app = isNativePlatform();
    const r = await fetch("/api/google/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: planId, app }) })
      .then((x) => x.json())
      .catch(() => null);
    if (!r?.url) {
      setBusy(null);
      setMessage("Connecting to Google isn't available right now. You can upload a Google Takeout file instead.");
      return;
    }
    if (app) {
      await Browser.open({ url: r.url });
      setBusy(null);
    } else window.location.href = r.url;
  }

  async function upload(f: File) {
    setBusy("upload");
    setMessage(null);
    const body = new FormData();
    body.append("file", f);
    const r = await fetch("/api/google/upload", { method: "POST", body }).then((x) => x.json()).catch(() => ({ error: "failed" }));
    setBusy(null);
    if (r.error) {
      setMessage(r.error === "too_big" ? "That file is too big. In Takeout, choose only Saved and Maps (your places)." : "That file couldn't be read. Upload the .zip from Google Takeout, or a list's .csv file.");
      return;
    }
    if (!r.places) {
      setMessage("No places in that file. In Takeout, choose Saved and Maps (your places).");
      return;
    }
    await loadStatus();
  }

  async function addPicked() {
    if (!lists) return;
    setBusy("add");
    const places = lists
      .filter((l) => picked.has(l.name))
      .flatMap((l) => l.places.map((p) => ({ name: p.name, category: p.category, address: p.address, lat: p.lat, lng: p.lng, note: p.note, url: p.url, source: "google" as const, source_label: l.name })));
    const n = await addPlaces(planId, places);
    setBusy(null);
    setDone(n);
    onAdded();
  }

  async function forget() {
    setBusy("forget");
    await fetch("/api/google/status", { method: "DELETE" }).catch(() => {});
    setLists(null);
    setBusy(null);
    await loadStatus();
  }

  const here = lists?.filter((l) => picked.has(l.name)).reduce((n, l) => n + l.places.length, 0) ?? 0;
  const withPlaces = lists?.filter((l) => l.places.length) ?? [];

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="g-h" onClick={onClose}>
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="mt-3 flex items-start gap-3">
          <GoogleMapsPin size={30} />
          <div className="min-w-0 flex-1">
            <p id="g-h" className="font-serif text-xl leading-tight">
              Your Google Maps places
            </p>
            <p className="text-xs text-muted">Pick what comes along to {countryName}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        {!status ? (
          <Loader2 className="mx-auto my-10 animate-spin text-muted" aria-hidden />
        ) : done !== null ? (
          <div className="py-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white">
              <Check size={22} aria-hidden />
            </span>
            <p className="mt-3 font-serif text-xl">{done ? `${done} ${done === 1 ? "place" : "places"} added` : "They're all on your list already"}</p>
            <button type="button" onClick={onClose} className="btn-accent mt-5">
              Done
            </button>
          </div>
        ) : status.status === "pending" && !status.places ? (
          <div className="py-8 text-center">
            <Loader2 className="mx-auto animate-spin text-accent" aria-hidden />
            <p className="mt-3 font-serif text-xl">Google is preparing your places</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">This usually takes a few minutes. You can close this; they&rsquo;ll be here when you come back.</p>
          </div>
        ) : status.places > 0 ? (
          <>
            <p className="eyebrow mt-5">Your lists</p>
            {!lists ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                <Loader2 size={15} className="animate-spin" aria-hidden /> Finding your places in {countryName}…
              </p>
            ) : withPlaces.length === 0 ? (
              <p className="mt-3 text-sm text-muted">None of your saved places are in {countryName} yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {withPlaces.map((l) => {
                  const on = picked.has(l.name);
                  return (
                    <li key={l.name}>
                      <button
                        type="button"
                        onClick={() => setPicked((s) => (s.has(l.name) ? new Set([...s].filter((x) => x !== l.name)) : new Set([...s, l.name])))}
                        className={cn("flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left", on ? "border-accent bg-accent-soft" : "border-line")}
                        aria-pressed={on}
                      >
                        <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2", on ? "border-accent bg-accent text-white" : "border-line")}>{on && <Check size={13} aria-hidden />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{l.name}</span>
                          <span className="block text-xs text-muted">
                            {l.places.length} in {countryName} · {l.total} {l.total === 1 ? "place" : "places"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {unchecked > 0 && lists && (
              <button type="button" onClick={loadLists} disabled={busy === "lists"} className="mt-3 text-xs font-semibold text-accent">
                {busy === "lists" ? "Looking…" : `Look through ${unchecked} more saved places`}
              </button>
            )}
            {lists && withPlaces.length > 0 && (
              <>
                <div className="mt-4 rounded-2xl bg-raised px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <Sparkles size={14} className="text-accent" aria-hidden /> {here} {here === 1 ? "place" : "places"} in {countryName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">Only places in {countryName} are added.</p>
                </div>
                <button type="button" onClick={addPicked} disabled={!here || busy === "add"} className="btn-accent mt-4 w-full">
                  {busy === "add" ? "Adding…" : `Add ${here} ${here === 1 ? "place" : "places"} to my trip`}
                </button>
              </>
            )}
            <div className="mt-5 flex items-center justify-between text-xs text-muted">
              <button type="button" onClick={() => file.current?.click()} className="font-semibold hover:text-ink">
                Upload a newer file
              </button>
              <button type="button" onClick={forget} disabled={busy === "forget"} className="hover:text-ink">
                Forget my Google places
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm leading-relaxed text-muted">Bring in the places you&rsquo;ve saved in Google Maps: your lists like Want to go, and your starred places. Only places are kept, nothing else from your Google account.</p>
            {status.status === "failed" && <p className="mt-3 rounded-xl bg-raised px-3.5 py-2.5 text-sm">Google couldn&rsquo;t send your places that time. Try again, or upload a Takeout file.</p>}
            {status.connectable && (
              <button type="button" onClick={connect} disabled={busy === "connect"} className="btn-accent mt-5 w-full">
                <GoogleMapsPin size={18} /> {busy === "connect" ? "Opening Google…" : "Connect Google Maps"}
              </button>
            )}
            <button type="button" onClick={() => file.current?.click()} disabled={busy === "upload"} className={cn("mt-3 w-full", status.connectable ? "btn-ghost" : "btn-accent")}>
              <Upload size={16} aria-hidden /> {busy === "upload" ? "Reading your places…" : "Upload a Google Takeout file"}
            </button>
            <details className="mt-4 text-xs text-muted">
              <summary className="cursor-pointer font-semibold">How to get the Takeout file</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>
                  Open{" "}
                  <a href="https://takeout.google.com" target="_blank" rel="noopener noreferrer" className="text-accent underline">
                    takeout.google.com
                  </a>{" "}
                  and tap <b>Deselect all</b>.
                </li>
                <li>
                  Tick <b>Saved</b> and <b>Maps (your places)</b>, then <b>Next step</b> and <b>Create export</b>.
                </li>
                <li>Google emails you a .zip in a few minutes. Upload it here as it is.</li>
              </ol>
            </details>
          </>
        )}
        {message && <p className="mt-3 text-sm text-red-700 dark:text-red-400">{message}</p>}
        <input
          ref={file}
          type="file"
          accept=".zip,.csv,.json,.geojson,application/zip,text/csv,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
      </div>
    </div>
  );
}
