"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, Loader2, Search } from "lucide-react";
import type { PickedPlaceLite, PlaceOption } from "@/lib/plans/core";
import { cn } from "@/lib/utils";
import { GoogleMapsPin } from "./GoogleSheet";

const looksLikeLink = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());
const newSession = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-0000-4000-8000-000000000000`.slice(0, 36));

/** Google asks for its name next to results from Google Maps. */
export function FromGoogle({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center justify-end gap-1 px-1 text-[10px] text-muted", className)}>
      Results from
      <span className="font-semibold tracking-tight">
        <span className="text-[#4285F4]">G</span>
        <span className="text-[#EA4335]">o</span>
        <span className="text-[#FBBC04]">o</span>
        <span className="text-[#4285F4]">g</span>
        <span className="text-[#34A853]">l</span>
        <span className="text-[#EA4335]">e</span>
      </span>
      Maps
    </p>
  );
}

/**
 * Search Google Maps as you type and pick a place: a trip's stops
 * (`mode="stop"`: anywhere, countries and towns too) or places for a
 * list (`mode="place"`: near the trip). Optionally a pasted Google Maps
 * link, or the words as they are.
 */
export function PlacePicker({
  mode,
  onPick,
  countries,
  near,
  placeholder,
  autoFocus,
  onLink,
  onPlain,
  id,
}: {
  mode: "stop" | "place";
  onPick: (p: PickedPlaceLite) => void | Promise<void>;
  countries?: string[];
  near?: { lat: number; lng: number } | null;
  placeholder: string;
  autoFocus?: boolean;
  onLink?: (url: string) => void | Promise<void>;
  onPlain?: (text: string) => void | Promise<void>;
  id?: string;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PlaceOption[]>([]);
  const [google, setGoogle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const session = useRef(newSession());
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const cc = (countries ?? []).join(",");
  const nearKey = near ? `${near.lat.toFixed(4)},${near.lng.toFixed(4)}` : "";

  useEffect(() => {
    clearTimeout(timer.current);
    const t = q.trim();
    if (t.length < 2 || looksLikeLink(t)) {
      setItems([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setBusy(true);
      const qs = new URLSearchParams({ q: t, mode, session: session.current });
      if (cc) qs.set("cc", cc);
      if (nearKey) qs.set("near", nearKey);
      const r = await fetch(`/api/places/search?${qs}`)
        .then((x) => x.json())
        .catch(() => ({ items: [] }));
      setItems(r.items ?? []);
      setGoogle(!!r.google);
      setBusy(false);
    }, 280);
    return () => clearTimeout(timer.current);
  }, [q, mode, cc, nearKey]);

  async function choose(o: PlaceOption) {
    setNote(null);
    let place = o.place ?? null;
    if (!place && o.google) {
      setBusy(true);
      const r = await fetch(`/api/places/pick?${new URLSearchParams({ id: o.id, session: session.current, name: o.main })}`)
        .then((x) => x.json())
        .catch(() => ({}));
      setBusy(false);
      place = r.place ?? null;
    }
    // A new session for the next search (Google bills typing + pick as one).
    session.current = newSession();
    if (!place) {
      setNote("That place couldn't be opened. Try another one?");
      return;
    }
    setQ("");
    setItems([]);
    setOpen(false);
    await onPick(place);
  }

  const t = q.trim();
  const link = looksLikeLink(t);
  const showList = open && t.length > 1 && (items.length > 0 || (link && !!onLink) || (!!onPlain && !busy));

  return (
    <div className="relative">
      {link ? <Link2 size={16} className="pointer-events-none absolute left-3.5 top-[22px] -translate-y-1/2 text-muted" aria-hidden /> : <Search size={16} className="pointer-events-none absolute left-3.5 top-[22px] -translate-y-1/2 text-muted" aria-hidden />}
      <input
        id={id}
        className="field pl-10 pr-10"
        placeholder={placeholder}
        value={q}
        autoFocus={autoFocus}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setNote(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (link && onLink) {
            void onLink(t);
            setQ("");
          } else if (items[0]) void choose(items[0]);
        }}
        aria-label={placeholder}
      />
      {busy && <Loader2 size={16} className="absolute right-3.5 top-[22px] -translate-y-1/2 animate-spin text-muted" aria-hidden />}
      {showList && (
        <div className="card absolute inset-x-0 top-full z-30 mt-1 overflow-hidden shadow-lg">
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {link && onLink ? (
              <li>
                <button
                  type="button"
                  onClick={async () => {
                    setQ("");
                    setOpen(false);
                    await onLink(t);
                  }}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left text-sm hover:bg-raised"
                >
                  <GoogleMapsPin size={18} /> Add the place from this link
                </button>
              </li>
            ) : (
              <>
                {items.map((o) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => choose(o)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-raised">
                      <GoogleMapsPin size={16} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{o.main}</span>
                        {o.secondary && <span className="block truncate text-xs text-muted">{o.secondary}</span>}
                      </span>
                      <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted">{o.kind}</span>
                    </button>
                  </li>
                ))}
                {onPlain && (
                  <li>
                    <button
                      type="button"
                      onClick={async () => {
                        setQ("");
                        setOpen(false);
                        await onPlain(t);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-muted hover:bg-raised"
                    >
                      Add &ldquo;{t}&rdquo; as it is
                    </button>
                  </li>
                )}
              </>
            )}
          </ul>
          {google && items.length > 0 && !link && <FromGoogle className="border-t border-line py-1.5" />}
        </div>
      )}
      {note && <p className="mt-1.5 text-xs text-muted">{note}</p>}
    </div>
  );
}
