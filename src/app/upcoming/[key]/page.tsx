import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Droplets, Info, MapPin, ShieldCheck, ShoppingBag, Ticket, TrainFront } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminId } from "@/lib/adminAuth";
import { countryByCode } from "@/lib/countries";
import { eventPhotoKind, eventStockPhoto } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { plansOn } from "@/lib/plans/release";
import { ensureUpcoming, INFO_FIELDS, snapshotFrom, type GoodToKnow } from "@/lib/plans/upcoming";
import { countdownLabel, daysBetween, todayIn } from "@/lib/plans/core";
import { GoingBar, InfoEditor, PlanItButton, Talk, WereYouThere, type Mine, type Post } from "@/components/plans/UpcomingParts";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<string, string> = { music: "Concert", festival: "Festival", sport: "Sport", conference: "Conference", arts: "Arts", other: "Event" };
const INFO_ICON: Record<keyof GoodToKnow, typeof Clock> = { doors: Clock, start: Clock, bags: ShoppingBag, bottles: Droplets, getting_there: TrainFront, rules: ShieldCheck, other: Info };

type Face = { id: string; username: string; display_name: string; avatar_url: string | null };

export async function generateMetadata({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const name = typeof searchParams.n === "string" ? searchParams.n.slice(0, 120) : null;
  return { title: name ?? "Upcoming event", robots: { index: false } };
}

function dayLabel(date: string, time: string | null) {
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return time ? `${d} · ${time}` : d;
}

export default async function UpcomingPage({ params, searchParams }: { params: { key: string }; searchParams: Record<string, string | undefined> }) {
  if (!(await plansOn())) notFound();
  const key = decodeURIComponent(params.key).slice(0, 200);
  const admin = createAdminClient();
  const event = await ensureUpcoming(admin, key, snapshotFrom(key, searchParams));
  if (!event) notFound();

  const user = await getAuthUser();
  const supabase = createClient();
  const today = todayIn(null);
  const past = event.event_date < today;
  const country = event.country_code ? countryByCode(event.country_code) : null;
  const where = [event.venue, event.city].filter(Boolean).join(", ");

  const [{ data: counts }, mineRow, friends, company, posts, isAdmin] = await Promise.all([
    supabase.rpc("upcoming_counts", { p_key: key }).maybeSingle(),
    user ? supabase.from("event_interest").select("going, wants_company").eq("event_key", key).eq("user_id", user.id).maybeSingle().then((r) => r.data as Mine) : Promise.resolve(null),
    user ? friendsGoing(supabase, user.id, key) : Promise.resolve([] as (Face & { going: boolean })[]),
    user ? supabase.rpc("upcoming_company", { p_key: key }).then((r) => (r.data ?? []) as Face[]) : Promise.resolve([] as Face[]),
    user ? loadPosts(supabase, key) : Promise.resolve([] as Post[]),
    adminId(),
  ]);
  const myPlan = user ? ((await supabase.from("trip_plans").select("id").eq("user_id", user.id).eq("event_key", key).maybeSingle()).data?.id as string | undefined) ?? null : null;
  const c = (counts ?? { going: 0, interested: 0 }) as { going: number; interested: number };
  const going = Number(c.going) || 0;
  const interested = Number(c.interested) || 0;

  const stock = eventStockPhoto(eventPhotoKind(event.category === "music" ? "concert" : event.category, event.name), key);
  const info = event.info ?? {};
  const infoRows = INFO_FIELDS.filter((f) => info[f.key]);
  const doorsAndStart = info.doors || info.start ? [info.doors && `Doors ${info.doors}`, info.start && `Starts ${info.start}`].filter(Boolean).join(" · ") : null;
  const lite = { event_key: event.event_key, name: event.name, event_date: event.event_date, venue: event.venue, city: event.city, country_code: event.country_code, category: event.category, url: event.url, image: event.image };
  const goingFriends = friends.filter((f) => f.going);
  const shownFriends = goingFriends.length ? goingFriends : friends;
  const firstNames = shownFriends.slice(0, 3).map((f) => f.display_name.split(" ")[0]);
  const sinceDays = past ? daysBetween(event.event_date, today) : 0;

  return (
    <div className="mx-auto max-w-2xl pb-24">
      <div className="relative flex h-80 items-end overflow-hidden bg-[#14110d] sm:mt-4 sm:rounded-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {event.image ? <img src={event.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-85" /> : stock && <StockImage photo={stock} sizes="(max-width: 672px) 100vw, 672px" aspect="16:10" priority className="opacity-85" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" aria-hidden />
        <Link href="/events" aria-label="Events" className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur hover:bg-black/50">
          <ArrowLeft size={19} />
        </Link>
        <div className="relative w-full px-5 pb-5 text-white">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
            <Ticket size={12} aria-hidden /> {CATEGORY_LABEL[event.category] ?? "Event"} · {dayLabel(event.event_date, event.start_time)}
          </p>
          <h1 className="mt-1.5 font-serif text-4xl leading-none md:text-5xl">{event.name}</h1>
          {where && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
              <MapPin size={13} aria-hidden /> {where}
              {country && ` ${country.flag}`}
            </p>
          )}
          <span className="mt-3 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
            {past ? (sinceDays === 1 ? "Yesterday" : `${sinceDays} days ago`) : event.event_date === today ? "Today" : countdownLabel({ start_date: event.event_date, end_date: event.event_date }, today)}
          </span>
        </div>
      </div>

      <div className="px-5">
        {past ? (
          mineRow && <WereYouThere event={lite} />
        ) : (
          <>
            <GoingBar event={lite} mine={mineRow} signedIn={!!user} company={company} ticketsUrl={event.url} />
            {user && <PlanItButton event={{ ...lite, start_time: event.start_time }} planId={myPlan} />}
          </>
        )}

        {(shownFriends.length > 0 || going + interested > 0) && (
          <div className="card mt-3 flex items-center gap-3 px-3.5 py-3">
            {shownFriends.length > 0 && (
              <span className="flex">
                {shownFriends.slice(0, 3).map((f, i) => (
                  <span key={f.id} className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-serif text-xs text-muted ring-2 ring-surface ${i ? "-ml-2" : ""}`}>
                    {f.avatar_url ? <Image src={f.avatar_url} alt="" fill sizes="56px" className="object-cover" /> : f.display_name.charAt(0)}
                  </span>
                ))}
              </span>
            )}
            <p className="flex-1 text-sm">
              {shownFriends.length > 0 && (
                <>
                  <b className="font-semibold">{firstNames.length < shownFriends.length ? `${firstNames.join(", ")} and ${shownFriends.length - firstNames.length} more` : firstNames.join(firstNames.length === 2 ? " and " : ", ")}</b>{" "}
                  <span className="text-muted">{goingFriends.length ? (shownFriends.length === 1 ? (past ? "went" : "is going") : past ? "went" : "are going") : shownFriends.length === 1 ? "is interested" : "are interested"}</span>
                </>
              )}
              {going + interested > 0 && (
                <span className="text-muted">
                  {shownFriends.length > 0 ? " · " : ""}
                  {[going && `${going} going`, interested && `${interested} interested`].filter(Boolean).join(", ")} on ExpandiaX
                </span>
              )}
            </p>
          </div>
        )}

        {!past && (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Talk</h2>
            <div className="mt-3">
              <Talk eventKey={key} posts={posts} me={user?.id ?? null} signedIn={!!user} />
            </div>
          </section>
        )}

        {(infoRows.length > 0 || isAdmin) && (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Good to know</h2>
            {infoRows.length > 0 && (
              <ul className="card mt-3 divide-y divide-line">
                {doorsAndStart && (
                  <li className="flex gap-3 px-3.5 py-3">
                    <Clock size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                    <span className="text-sm font-semibold">{doorsAndStart}</span>
                  </li>
                )}
                {infoRows
                  .filter((f) => f.key !== "doors" && f.key !== "start")
                  .map((f) => {
                    const I = INFO_ICON[f.key];
                    return (
                      <li key={f.key} className="flex gap-3 px-3.5 py-3">
                        <I size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{f.label}</span>
                          <span className="block text-xs leading-relaxed text-muted">{info[f.key]}</span>
                        </span>
                      </li>
                    );
                  })}
              </ul>
            )}
            {infoRows.length > 0 && <p className="mt-2 text-[11px] text-muted">{event.info_from === "organiser" ? "From the organiser" : "From the ticket listing"}{event.info_updated_at ? ` · updated ${new Date(event.info_updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}. Check the organiser&rsquo;s page before you go.</p>}
            {isAdmin && <InfoEditor eventKey={key} info={info as Record<string, string | undefined>} />}
          </section>
        )}
      </div>
    </div>
  );
}

async function friendsGoing(supabase: ReturnType<typeof createClient>, userId: string, key: string): Promise<(Face & { going: boolean })[]> {
  const { data: follows } = await supabase.from("follows").select("followee_id").eq("follower_id", userId);
  const ids = (follows ?? []).map((f) => f.followee_id as string);
  if (!ids.length) return [];
  const { data: rows } = await supabase.from("event_interest").select("user_id, going").eq("event_key", key).in("user_id", ids.slice(0, 500));
  if (!rows?.length) return [];
  const { data: people } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", rows.map((r) => r.user_id));
  const goingOf = new Map(rows.map((r) => [r.user_id as string, !!r.going]));
  return ((people ?? []) as Face[]).map((p) => ({ ...p, going: goingOf.get(p.id) ?? false })).sort((a, b) => Number(b.going) - Number(a.going));
}

async function loadPosts(supabase: ReturnType<typeof createClient>, key: string): Promise<Post[]> {
  const { data } = await supabase.from("upcoming_event_posts").select("id, parent_id, body, created_at, user_id").eq("event_key", key).order("created_at").limit(300);
  const rows = (data ?? []) as { id: string; parent_id: string | null; body: string; created_at: string; user_id: string }[];
  if (!rows.length) return [];
  const { data: people } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", [...new Set(rows.map((r) => r.user_id))]);
  const byId = new Map(((people ?? []) as Face[]).map((p) => [p.id, p]));
  const posts = rows.flatMap((r) => {
    const user = byId.get(r.user_id);
    return user ? [{ id: r.id, parent_id: r.parent_id, body: r.body, created_at: r.created_at, user }] : [];
  });
  // Newest conversations first; replies stay in order under them.
  const top = posts.filter((p) => !p.parent_id).reverse();
  return [...top, ...posts.filter((p) => p.parent_id)];
}
