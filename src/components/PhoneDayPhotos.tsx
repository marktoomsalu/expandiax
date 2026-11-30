"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, Heart, Play, Smartphone } from "lucide-react";
import { photoFile, photosBetween, photoThumbs, type DayPhoto } from "@/lib/photoScan";
import { loadLibraryItems, nativeLibraryLoad } from "@/lib/nativePhotoPicker";
import { tapLight } from "@/lib/haptics";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLabel = (d: string) => {
  const x = new Date(`${d}T12:00:00Z`);
  return `${WEEKDAYS[x.getUTCDay()]} ${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
};
const duration = (s = 0) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Show = "all" | "photos" | "videos";

/**
 * Adding a trip's or an event's photos and videos in the iPhone app (build 15
 * on; videos from build 25): straight to what was taken on its own days,
 * grouped by day from the first, instead of the whole library. Tap the ones
 * to keep, then add them; they go up through the same uploader as any other
 * (its limits, its cover). At the bottom, the way to everything else.
 */
export function PhoneDayPhotos({
  from,
  to,
  photosLeft,
  videosLeft,
  videoQuality,
  onAdd,
  onFound,
}: {
  from: string;
  to: string;
  photosLeft: number;
  videosLeft: number;
  videoQuality: "standard" | "hd";
  onAdd: (files: File[]) => Promise<void> | void;
  /** How many it found on the phone (0: none, so the page offers the whole library instead). */
  onFound?: (n: number) => void;
}) {
  const [items, setItems] = useState<DayPhoto[] | null>(null);
  const [byId, setById] = useState(false);
  const [open, setOpen] = useState(true);
  const [show, setShow] = useState<Show>("all");
  const [picked, setPicked] = useState<string[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<{ done: number; total: number; fraction: number } | null>(null);
  const asked = useRef(new Set<string>());

  useEffect(() => {
    let alive = true;
    void (async () => {
      // Videos too, where this app build can hand them over (build 25 on).
      const load = await nativeLibraryLoad();
      const found = await photosBetween(from, to, { videos: load });
      if (!alive) return;
      setById(load);
      setItems(found);
      onFound?.(found?.length ?? 0);
    })();
    return () => {
      alive = false;
    };
  }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  const videoCount = useMemo(() => (items ?? []).filter((p) => p.v).length, [items]);
  const photoCount = (items?.length ?? 0) - videoCount;
  const favourites = useMemo(() => (items ?? []).filter((p) => p.f).length, [items]);
  const days = useMemo(() => {
    const by = new Map<string, DayPhoto[]>();
    for (const p of items ?? []) {
      if ((show === "photos" && p.v) || (show === "videos" && !p.v)) continue;
      by.set(p.t.slice(0, 10), [...(by.get(p.t.slice(0, 10)) ?? []), p]);
    }
    return [...by.entries()];
  }, [items, show]);

  const want = useCallback((ids: string[]) => {
    const need = ids.filter((id) => !asked.current.has(id));
    if (!need.length) return;
    need.forEach((id) => asked.current.add(id));
    void photoThumbs(need, 300).then((got) => setThumbs((prev) => ({ ...prev, ...got })));
  }, []);

  if (!items || !items.length) return null;

  const pickedVideos = picked.filter((id) => items.find((p) => p.id === id)?.v).length;
  const pickedPhotos = picked.length - pickedVideos;
  const full = (p: DayPhoto) => (p.v ? pickedVideos >= videosLeft : pickedPhotos >= photosLeft);

  function toggle(p: DayPhoto) {
    tapLight();
    setPicked((list) => (list.includes(p.id) ? list.filter((x) => x !== p.id) : full(p) ? list : [...list, p.id]));
  }

  async function add() {
    if (!items) return;
    setProgress({ done: 0, total: picked.length, fraction: 0 });
    let files: File[] = [];
    if (byId) {
      // Photos and videos through the app's own picker path (iCloud, video size as chosen).
      files = (await loadLibraryItems(picked, setProgress, videoQuality)).files;
    } else {
      for (const [n, id] of picked.entries()) {
        const f = await photoFile(id);
        if (f) files.push(f);
        setProgress({ done: n + 1, total: picked.length, fraction: (n + 1) / picked.length });
      }
    }
    await onAdd(files);
    setPicked([]);
    setProgress(null);
  }

  const what = videoCount ? "photos and videos" : "photos";
  const addLabel = [pickedPhotos && plural(pickedPhotos, "photo", "photos"), pickedVideos && plural(pickedVideos, "video", "videos")].filter(Boolean).join(" and ");
  const firstDay = days[0]?.[0];

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-line bg-surface">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={open}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Smartphone size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Your {what} from these days</span>
          <span className="block text-xs text-muted">
            {[photoCount && plural(photoCount, "photo", "photos"), videoCount && plural(videoCount, "video", "videos")].filter(Boolean).join(" · ")} on this phone
            {favourites > 0 && (
              <>
                {" · "}
                <Heart size={11} className="-mt-0.5 inline fill-accent text-accent" aria-hidden /> {favourites}
                <span className="sr-only"> {favourites === 1 ? "favourite" : "favourites"}</span>
              </>
            )}{" "}
            · {from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`}
          </span>
        </span>
        <ChevronDown size={18} className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && videoCount > 0 && photoCount > 0 && (
        <div className="flex gap-1.5 px-4 pb-1" role="tablist" aria-label="Show">
          {(
            [
              ["all", "All"],
              ["videos", `Videos · ${videoCount}`],
              ["photos", `Photos · ${photoCount}`],
            ] as [Show, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={show === k}
              onClick={() => {
                tapLight();
                setShow(k);
              }}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", show === k ? "border-accent bg-accent text-white" : "border-line text-muted")}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="max-h-[60vh] overflow-y-auto px-3 pb-3">
          {days.map(([d, list], i) => (
            <motion.section key={d} onViewportEnter={() => want(list.map((p) => p.id))} className="pt-2">
              <p className="sticky top-0 z-10 bg-surface/95 px-1 py-1.5 text-xs font-semibold text-muted backdrop-blur">
                {d === firstDay && from !== to ? "Day 1" : from !== to ? `Day ${i + 1}` : "That day"} · {dayLabel(d)}
              </p>
              <div className="grid grid-cols-4 gap-1">
                {list.map((p) => {
                  const on = picked.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggle(p)}
                      aria-pressed={on}
                      aria-label={`${p.v ? `Video, ${duration(p.dur)},` : "Photo"} at ${p.t.slice(11)}${p.f ? ", a favourite" : ""}`}
                      className={cn("relative aspect-square overflow-hidden rounded-md bg-line/40", on && "ring-[3px] ring-accent ring-inset", !on && full(p) && "opacity-40")}
                    >
                      {thumbs[p.id] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbs[p.id]} alt="" className={cn("h-full w-full object-cover transition-transform", on && "scale-90 rounded-sm")} />
                      )}
                      {/* A video: its length, as in their Photos app. */}
                      {p.v && (
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-0.5 bg-gradient-to-t from-black/60 to-transparent px-1 pb-0.5 pt-3 text-[10px] font-semibold text-white">
                          <Play size={9} className="fill-white" aria-hidden />
                          {duration(p.dur)}
                        </span>
                      )}
                      {/* A favourite in their Photos app: the same white heart, in the same corner. */}
                      {p.f && (
                        <Heart size={14} className="absolute bottom-1 left-1 fill-white text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" aria-hidden />
                      )}
                      {on && (
                        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white shadow">
                          <Check size={12} strokeWidth={3} aria-hidden />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.section>
          ))}
          {days.length === 0 && <p className="py-6 text-center text-sm text-muted">No {show} from these days.</p>}
        </div>
      )}

      {picked.length > 0 && (
        <div className="border-t border-line p-3">
          <button type="button" onClick={() => void add()} disabled={!!progress} className="btn-accent relative w-full overflow-hidden">
            {progress && <span className="absolute inset-y-0 left-0 bg-white/20 transition-[width]" style={{ width: `${Math.round(progress.fraction * 100)}%` }} aria-hidden />}
            <span className="relative">{progress ? `Adding… ${progress.done} of ${progress.total}` : `Add ${addLabel}`}</span>
          </button>
          {picked.length > 0 && (pickedPhotos >= photosLeft || pickedVideos >= videosLeft) && (
            <p className="mt-2 text-center text-xs text-muted">That&apos;s as many {pickedVideos >= videosLeft ? "videos" : "photos"} as this one can hold.</p>
          )}
        </div>
      )}
    </div>
  );
}
