import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ChevronRight, Clock, MapPin, MessageCircle, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { eventPhotoKind, eventStockPhoto } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { nearbyPlaces, placesConfigured } from "@/lib/plans/googlePlaces";
import { countdownLabel, daysBetween, distanceLabel, mapsDirectionsUrl, mapsPlaceUrl, metresBetween, planPhase, todayIn, type TripPlan } from "@/lib/plans/core";
import type { Upcoming } from "@/lib/plans/upcoming";
import { PlanBoard, type BoardPlace } from "@/components/plans/PlanBoard";
import { DriftPhoto, HeroPeople, InviteBanner, JoinRequests, Rise, type Face } from "@/components/plans/TogetherParts";
import { Tickets } from "@/components/plans/Tickets";
import type { Member, Together } from "@/lib/plans/planData";
import { AddToPlan } from "@/components/plans/AddToPlan";
import { CategoryIcon } from "@/components/plans/CategoryIcon";
import { FromGoogle } from "@/components/plans/PlacePicker";
import { PlanActions, PlanChecklist } from "@/components/plans/PlanParts";
import { WereYouThere } from "@/components/plans/UpcomingParts";


function dayLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** An event you're planning: your checklist, food nearby, your list, and (for one on sale) who's going and talk. */
export async function EventPlan({
  plan,
  places,
  userId,
  together,
  canEdit,
  inviter,
  candidates,
  owner,
}: {
  plan: TripPlan;
  places: BoardPlace[];
  userId: string;
  together: Together;
  canEdit: boolean;
  inviter: Member | null;
  candidates: (Face & { note: string })[];
  owner: boolean;
}) {
  const joined = together.members.filter((m) => m.status === "joined");
  const requested = together.members.filter((m) => m.status === "requested");
  const supabase = createClient();
  const e = plan.event ?? {};
  const today = todayIn(null);
  const phase = planPhase(plan, today);
  const key = plan.event_key;
  const venueName = e.venue || e.city || plan.title;
  const venueLine = [e.venue, e.city].filter(Boolean).join(", ");
  const at = e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null;
  const country = countryByCode(plan.country_code);
  const stock = e.image ? null : eventStockPhoto(eventPhotoKind(e.category === "music" ? "concert" : (e.category ?? "other"), plan.title), plan.id);

  const [listing, social] = await Promise.all([
    key ? supabase.from("upcoming_events").select("*").eq("event_key", key).maybeSingle().then((r) => r.data as Upcoming | null) : Promise.resolve(null),
    key ? whoIsGoing(supabase, userId, key) : Promise.resolve(null),
  ]);
  const info = listing?.info ?? {};
  const toGo = daysBetween(today, plan.start_date);
  const stats = [
    info.doors ? [info.doors, "doors"] : null,
    e.time || info.start ? [e.time || info.start, "starts"] : null,
    phase === "upcoming" ? [toGo > 99 ? countdownLabel(plan, today).replace(/^In /, "") : String(toGo), toGo === 1 ? "day to go" : toGo > 99 ? "to go" : "days to go"] : null,
    social ? [String(social.friends.length), social.friends.length === 1 ? "friend going" : "friends going"] : null,
  ].filter((x): x is [string, string] => !!x && !!x[0]).slice(0, 3);

  return (
    <div className="mx-auto max-w-2xl pb-24">
      <div className="relative flex h-[300px] items-end overflow-hidden bg-[#14110d] sm:mt-4 sm:rounded-[32px] md:h-80">
        <DriftPhoto>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {e.image ? <img src={e.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-85" /> : stock && <StockImage photo={stock} sizes="(max-width: 672px) 100vw, 672px" aspect="16:9" priority className="opacity-85" />}
        </DriftPhoto>
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" aria-hidden />
        <Link href="/plans" aria-label="Your plans" className="absolute left-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur hover:bg-black/50">
          <ArrowLeft size={19} />
        </Link>
        <Rise delay={0.1} className="relative w-full px-5 pb-5 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">{phase === "over" ? "Your event" : `Your next event · ${countdownLabel(plan, today).toLowerCase()}`}</p>
          <h1 className="mt-1 font-serif text-4xl leading-none md:text-5xl">{plan.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-white/85">
            <MapPin size={13} aria-hidden /> {[venueLine, dayLabel(plan.start_date)].filter(Boolean).join(" · ")}
            {country && ` ${country.flag}`}
          </p>
          <HeroPeople planId={plan.id} members={joined} me={userId} candidates={candidates} canInvite={canEdit && phase !== "over"} />
        </Rise>
      </div>

      <div className="px-5">
        {together.members.some((m) => m.id === userId && m.status === "invited") && <InviteBanner planId={plan.id} by={inviter} eventKey={key} />}
        {canEdit && requested.length > 0 && <JoinRequests planId={plan.id} people={requested} />}
        {phase === "over" && canEdit && (
          <WereYouThere
            event={{ event_key: key ?? `plan-${plan.id}`, name: plan.title, event_date: plan.start_date, venue: e.venue ?? "", city: e.city ?? "", country_code: plan.country_code, category: e.category ?? "other", url: e.url ?? null, image: e.image ?? null }}
          />
        )}

        {stats.length > 0 && (
          <div className="mt-5 grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
            {stats.map(([n, l]) => (
              <div key={l} className="card px-2 py-3">
                <p className="font-serif text-2xl leading-none">{n}</p>
                <p className="mt-1 text-[11px] text-muted">{l}</p>
              </div>
            ))}
          </div>
        )}

        {phase !== "over" && canEdit && (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Your plan</h2>
            <PlanChecklist
              planId={plan.id}
              checklist={plan.checklist ?? {}}
              items={[
                { key: "tickets", title: "Tickets", detail: e.url ? "Get them from the organiser" : "Got yours?", href: e.url ?? null, linkLabel: "Tickets" },
                { key: "getting_there", title: "Getting there", detail: venueLine ? `Directions to ${e.venue || e.city}` : "How you'll get there", href: venueLine ? mapsDirectionsUrl(venueLine, e.place_id) : null, linkLabel: "Directions" },
                { key: "stay", title: "Where to stay", detail: e.city ? `Coming from elsewhere? Places to stay near ${e.venue || e.city}` : "If you're coming from elsewhere", href: venueLine ? mapsPlaceUrl(`hotels near ${venueLine}`) : null, linkLabel: "Hotels" },
              ]}
            />
          </section>
        )}

        {phase !== "over" && joined.length > 1 && <Tickets planId={plan.id} me={userId} people={joined.map((m) => ({ ...m, has: m.has_ticket }))} canEdit={canEdit} />}

        {phase !== "over" && at && placesConfigured() && canEdit && (
          <Suspense fallback={null}>
            <FoodNearby planId={plan.id} at={at} />
          </Suspense>
        )}

        <PlanBoard
          plan={plan}
          places={places}
          members={joined}
          votes={together.votes}
          polls={together.polls}
          messages={together.messages}
          me={userId}
          canEdit={canEdit}
          countries={plan.country_code ? [plan.country_code] : []}
          near={at}
          areaName={venueName}
          countryName={country?.name ?? ""}
          stops={at ? [{ name: venueName, place_id: e.place_id ?? null, lat: at.lat, lng: at.lng, country_code: plan.country_code, scale: "place" }] : []}
          tabs={["ideas", "map", "together"]}
          google={false}
        />

        {social && (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Who&rsquo;s going</h2>
            {social.friends.length > 0 && (
              <div className="card mt-3 flex items-center gap-3 px-3.5 py-3">
                <span className="flex">
                  {social.friends.slice(0, 3).map((f, i) => (
                    <span key={f.id} className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-serif text-xs text-muted ring-2 ring-surface ${i ? "-ml-2" : ""}`}>
                      {f.avatar_url ? <Image src={f.avatar_url} alt="" fill sizes="56px" className="object-cover" /> : f.display_name.charAt(0)}
                    </span>
                  ))}
                </span>
                <p className="flex-1 text-sm">
                  <b className="font-semibold">{social.friends.slice(0, 3).map((f) => f.display_name.split(" ")[0]).join(", ")}</b> <span className="text-muted">{social.friends.length === 1 ? "is going" : "are going"}</span>
                </p>
              </div>
            )}
            <ul className="card mt-3 divide-y divide-line">
              {[
                { href: `/upcoming/${encodeURIComponent(key!)}`, Icon: Users, title: "Going alone?", text: social.company ? `${social.company} ${social.company === 1 ? "person is" : "people are"} looking for company` : "Say you're up for company" },
                { href: `/upcoming/${encodeURIComponent(key!)}`, Icon: MessageCircle, title: "Talk", text: social.posts ? `${social.posts} ${social.posts === 1 ? "message" : "messages"} from people going` : "Ask the people going" },
                ...(Object.keys(info).length ? [{ href: `/upcoming/${encodeURIComponent(key!)}`, Icon: Clock, title: "Good to know", text: [info.bags, info.bottles, info.getting_there].filter(Boolean)[0] ?? "Doors, bags, getting there" }] : []),
              ].map(({ href, Icon, title, text }) => (
                <li key={title}>
                  <Link href={href} className="flex items-center gap-3 px-3.5 py-3 hover:bg-raised">
                    <Icon size={17} className="shrink-0 text-accent" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{title}</span>
                      <span className="block truncate text-xs text-muted">{text}</span>
                    </span>
                    <ChevronRight size={16} className="text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {canEdit && <PlanActions planId={plan.id} name={plan.title} owner={owner} />}
      </div>
    </div>
  );
}

async function whoIsGoing(supabase: ReturnType<typeof createClient>, userId: string, key: string) {
  const [{ data: follows }, { data: company }, { count: posts }] = await Promise.all([
    supabase.from("follows").select("followee_id").eq("follower_id", userId),
    supabase.rpc("upcoming_company", { p_key: key }),
    supabase.from("upcoming_event_posts").select("id", { count: "exact", head: true }).eq("event_key", key),
  ]);
  const ids = (follows ?? []).map((f) => f.followee_id as string);
  let friends: Face[] = [];
  if (ids.length) {
    const { data: rows } = await supabase.from("event_interest").select("user_id").eq("event_key", key).eq("going", true).in("user_id", ids.slice(0, 500));
    if (rows?.length) {
      const { data: people } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", rows.map((r) => r.user_id));
      friends = (people ?? []) as Face[];
    }
  }
  return { friends, company: ((company ?? []) as Face[]).length, posts: posts ?? 0 };
}

/** Before the show: places to eat and drink near the venue, from Google Maps. */
async function FoodNearby({ planId, at }: { planId: string; at: { lat: number; lng: number } }) {
  const list = await nearbyPlaces(at.lat, at.lng, ["restaurant", "cafe", "bar"], 1000, 6).catch((err) => {
    console.error("nearby food", err instanceof Error ? err.message : err);
    return [];
  });
  if (!list.length) return null;
  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl">Before it starts</h2>
        <span className="text-xs text-muted">Near the venue</span>
      </div>
      <ul className="mt-3 space-y-2">
        {list.map((p) => (
          <li key={p.placeId} className="card flex items-center gap-3 px-3.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-muted">
              <CategoryIcon category={p.category} />
            </span>
            <a href={mapsPlaceUrl(p.name, p.placeId)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold hover:text-accent">{p.name}</span>
              <span className="block truncate text-xs text-muted">
                {p.kind} · {distanceLabel(metresBetween(at, p))}
              </span>
            </a>
            <AddToPlan planId={planId} place={{ name: p.name, category: p.category, address: p.address, lat: p.lat, lng: p.lng, google_place_id: p.placeId, source: "google", source_label: "Near the venue" }} />
          </li>
        ))}
      </ul>
      <FromGoogle className="mt-2" />
    </section>
  );
}
