import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, ChevronRight } from "lucide-react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { countryByCode } from "@/lib/countries";
import { stockPhotoFor } from "@/lib/stockPhotos";
import { StockImage } from "@/components/StockImage";
import { nearbyEvents } from "@/lib/concerts";
import { plansOn } from "@/lib/plans/release";
import { inviteCandidates, loadPlan, loadTogether, peopleWhoveBeen } from "@/lib/plans/planData";
import { tripSuggestions } from "@/lib/plans/wikivoyage";
import { CATEGORY_LABEL, countdownLabel, dateRangeLabel, daysBetween, planName, planPhase, planTowns, todayIn, upcomingHref } from "@/lib/plans/core";
import { EventPlan } from "./EventPlan";
import { AddToPlan } from "@/components/plans/AddToPlan";
import { PlanBoard } from "@/components/plans/PlanBoard";
import { AskButton, PlanActions, WelcomeHome } from "@/components/plans/PlanParts";
import { DriftPhoto, HeroPeople, InviteBanner, JoinRequests, Rise } from "@/components/plans/TogetherParts";

export const dynamic = "force-dynamic";

export const metadata = { title: "Your plan", robots: { index: false } };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl">{title}</h2>
        {note && <span className="text-xs text-muted">{note}</span>}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default async function PlanPage({ params, searchParams }: { params: { id: string }; searchParams: { google?: string } }) {
  if (!(await plansOn())) notFound();
  const user = await getAuthUser();
  if (!user) redirect(`/sign-in?next=/plans/${params.id}`);
  const supabase = createClient();
  const found = await loadPlan(supabase, user.id, params.id);
  if (!found) notFound();
  const { plan, places, myStatus } = found;
  const together = await loadTogether(supabase, plan);
  const joined = together.members.filter((m) => m.status === "joined");
  const requested = together.members.filter((m) => m.status === "requested");
  const meMember = together.members.find((m) => m.id === user.id);
  const owner = plan.user_id === user.id;
  const canEdit = myStatus === "joined";
  const inviter = myStatus === "invited" ? (together.members.find((m) => m.owner) ?? null) : null;
  const candidates = canEdit ? await inviteCandidates(supabase, user.id, plan.country_code) : [];

  if (plan.kind === "event") {
    return <EventPlan plan={plan} places={places} userId={user.id} together={together} canEdit={canEdit} inviter={inviter} candidates={candidates} owner={owner} />;
  }

  const code = plan.country_code ?? "";
  const countryName = countryByCode(code)?.name ?? code;
  const codes = plan.countries?.length ? plan.countries : [code];
  const name = planName(plan, (c) => countryByCode(c)?.name, code);
  const today = todayIn(null);
  const phase = planPhase(plan, today);
  const towns = planTowns(plan.places);
  const photo = stockPhotoFor(code, plan.id);
  const near = (plan.stops ?? []).find((s) => s.lat !== null && s.lng !== null && s.scale !== "country");
  // Each country of the trip, with its towns, for "welcome home".
  const visits = codes.map((c) => ({ code: c, name: countryByCode(c)?.name ?? c, towns: (plan.stops ?? []).filter((s) => s.country_code === c && s.scale !== "country").map((s) => ({ name: s.name, lat: s.lat, lng: s.lng })) }));
  if (!plan.stops?.length && visits[0]) visits[0].towns = towns.map((t) => ({ name: t, lat: null, lng: null }));
  const myVisit = owner ? plan.became_visit_id : (meMember?.became_visit_id ?? null);

  return (
    <div className="mx-auto max-w-2xl pb-24">
      <div className="relative h-[320px] overflow-hidden bg-[#2b0b2e] sm:mt-4 sm:rounded-[32px] md:h-[360px]">
        {photo && (
          <DriftPhoto>
            <StockImage photo={photo} sizes="(max-width: 672px) 100vw, 672px" aspect="16:10" priority />
          </DriftPhoto>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1b0a1d] via-black/10 to-black/35" aria-hidden />
        <Link href="/plans" aria-label="Your plans" className="absolute left-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur hover:bg-black/50">
          <ArrowLeft size={19} />
        </Link>
        {photo && (
          <a href={photo.photoUrl} target="_blank" rel="noopener noreferrer" className="absolute right-3 top-4 z-10 text-[10px] text-white/60 hover:text-white">
            {photo.author} / Unsplash
          </a>
        )}
        <Rise delay={0.1} className="absolute inset-x-0 bottom-0 px-5 pb-5 text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
            {phase !== "over" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff9a3c]" />} {phase === "now" ? "You're there" : countdownLabel(plan, today)}
          </span>
          <h1 className="mt-2 font-serif text-[2.6rem] leading-[0.95] md:text-5xl">{name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-white/85">
            <CalendarDays size={13} aria-hidden /> {dateRangeLabel(plan.start_date, plan.end_date)} · {codes.map((c) => `${countryByCode(c)?.flag ?? ""} ${countryByCode(c)?.name ?? c}`).join(", ")}
          </p>
          <HeroPeople planId={plan.id} members={joined} me={user.id} candidates={candidates} canInvite={canEdit && phase !== "over"} />
        </Rise>
      </div>

      <div className="px-5">
        {myStatus === "invited" && <InviteBanner planId={plan.id} by={inviter} eventKey={null} />}
        {canEdit && requested.length > 0 && <JoinRequests planId={plan.id} people={requested} />}
        {canEdit && phase === "over" && !myVisit && <WelcomeHome plan={plan} userId={user.id} placeName={name} visits={visits} owner={owner} />}
        {phase === "over" && myVisit && (
          <Link href={`/my-world/${code.toLowerCase()}/visits/${myVisit}`} className="card mt-5 block px-4 py-3 text-sm hover:border-accent">
            <b className="font-semibold">This trip is in your world now.</b> <span className="text-accent">Open it →</span>
          </Link>
        )}

        <PlanBoard
          plan={plan}
          places={places}
          members={joined}
          votes={together.votes}
          polls={together.polls}
          messages={together.messages}
          me={user.id}
          canEdit={canEdit}
          countries={codes}
          near={near ? { lat: near.lat!, lng: near.lng! } : null}
          areaName={name}
          countryName={countryName}
          stops={plan.stops ?? []}
          tabs={["ideas", "map", "days", "together"]}
          google={phase !== "over"}
          openGoogle={!!searchParams.google}
          googleResult={searchParams.google}
        />

        {phase !== "over" && canEdit && (
          <>
            <Suspense fallback={<SectionSkeleton title="Suggested for you" />}>
              <Suggestions planId={plan.id} towns={towns} countryName={countryName} />
            </Suspense>
            <Suspense fallback={null}>
              <Friends planId={plan.id} userId={user.id} code={code} countryName={countryName} />
            </Suspense>
            <Suspense fallback={<SectionSkeleton title="While you're there" />}>
              <WhileThere code={code} from={plan.start_date} until={plan.end_date} />
            </Suspense>
          </>
        )}

        {myStatus !== "invited" && <PlanActions planId={plan.id} name={name} editable={canEdit} owner={owner} />}
      </div>
    </div>
  );
}

function SectionSkeleton({ title }: { title: string }) {
  return (
    <Section title={title}>
      <div className="flex gap-3 overflow-hidden">
        <div className="h-60 w-[78%] shrink-0 animate-pulse rounded-3xl bg-raised sm:w-64" />
        <div className="h-60 w-[78%] shrink-0 animate-pulse rounded-3xl bg-raised sm:w-64" />
      </div>
    </Section>
  );
}

async function Friends({ planId, userId, code, countryName }: { planId: string; userId: string; code: string; countryName: string }) {
  const people = await peopleWhoveBeen(createClient(), userId, code);
  if (!people.length) return null;
  const [first, ...rest] = people;
  const firstName = (p: (typeof people)[number]) => p.person.display_name.split(" ")[0] || p.person.username;
  return (
    <Section title="From people who've been">
      <ul className="space-y-2.5">
        {[first, ...rest.slice(0, 2)].map((b) => (
          <li key={b.person.id} className="card px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Link href={`/u/${b.person.username}`} className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-raised">
                {b.person.avatar_url ? <Image src={b.person.avatar_url} alt="" fill sizes="72px" className="object-cover" /> : <span className="flex h-full items-center justify-center font-serif text-sm text-muted">{b.person.display_name.charAt(0)}</span>}
              </Link>
              <p className="min-w-0 flex-1 text-sm">
                <Link href={`/u/${b.person.username}`} className="font-semibold hover:text-accent">
                  {b.person.display_name}
                </Link>{" "}
                <span className="text-muted">
                  was {b.towns.length ? `in ${b.towns.slice(0, 2).map((t) => t.name).join(" and ")}` : `in ${countryName}`}
                  {b.year ? ` in ${b.year}` : ""}
                </span>
              </p>
              <AskButton person={b.person} code={code} name={countryName} />
            </div>
            {b.highlight && <p className="mt-2 line-clamp-3 font-serif text-[15px] italic leading-snug">&ldquo;{b.highlight}&rdquo;</p>}
            {b.towns.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {b.towns.slice(0, 3).map((t) => (
                  <AddToPlan key={t.name} planId={planId} label={`Add ${t.name}`} place={{ name: t.name, category: "place", lat: t.lat, lng: t.lng, source: "tip", source_label: `${firstName(b)}'s tip` }} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {rest.length > 2 && (
        <p className="mt-2 px-1 text-xs text-muted">
          {rest
            .slice(2)
            .map((b) => firstName(b))
            .join(", ")}{" "}
          {rest.length - 2 === 1 ? "has" : "have"} been to {countryName} too
        </p>
      )}
    </Section>
  );
}

const KIND_LABEL = { see: "See", do: "Do", eat: "Eat", drink: "Drink" } as const;

/** Big swipeable cards that line up with the page, one tap to add. */
async function Suggestions({ planId, towns, countryName }: { planId: string; towns: string[]; countryName: string }) {
  const list = await tripSuggestions(towns, countryName, 18).catch(() => []);
  if (!list.length) return null;
  return (
    <Section
      title="Suggested for you"
      note={
        <a href="https://en.wikivoyage.org" target="_blank" rel="noopener noreferrer" className="hover:text-ink">
          From Wikivoyage
        </a>
      }
    >
      <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2">
        {list.map((s) => (
          <li key={`${s.destination}-${s.name}`} className="group relative h-64 w-[78%] shrink-0 snap-start overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff4f8b] to-[#7c5cff] shadow-md transition-transform duration-300 hover:-translate-y-1 sm:w-64">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.image && <img src={s.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" aria-hidden />
            <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur">{KIND_LABEL[s.kind]}</span>
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <p className="font-serif text-xl leading-tight">{s.name}</p>
              <p className="mt-0.5 text-[11px] text-white/75">
                {CATEGORY_LABEL[s.category]}
                {s.destination !== countryName && ` · ${s.destination}`}
              </p>
              {s.text && <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-white/85">{s.text}</p>}
              <div className="mt-3">
                <AddToPlan onLight={false} planId={planId} label="Add to ideas" place={{ name: s.name, category: s.category, lat: s.lat, lng: s.lng, url: s.url, note: s.text.slice(0, 200), source: "suggestion", source_label: "Wikivoyage" }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-muted">Text from Wikivoyage, CC BY-SA 4.0. Photos from Wikimedia Commons.</p>
    </Section>
  );
}

async function WhileThere({ code, from, until }: { code: string; from: string; until: string }) {
  const today = todayIn(null);
  if (until < today) return null;
  const events = await nearbyEvents({ countryCode: code }, 8, { from: from > today ? from : today, until }).catch(() => []);
  if (!events.length) return null;
  return (
    <Section title="While you're there">
      <ul className="card divide-y divide-line">
        {events.slice(0, 6).map((e) => {
          const after = daysBetween(from, e.date);
          return (
            <li key={e.id}>
              <Link
                href={upcomingHref({ key: e.id, name: e.name, date: e.date, time: e.time, venue: e.venue, city: e.city, countryCode: e.countryCode, category: e.category, url: e.url, image: e.image })}
                className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-raised"
              >
                <span className="flex w-11 shrink-0 flex-col items-center rounded-md border border-line bg-raised py-1 leading-tight">
                  <span className="text-[10px] font-semibold uppercase text-accent">{MONTHS[Number(e.date.slice(5, 7)) - 1]}</span>
                  <span className="font-serif text-lg">{Number(e.date.slice(8, 10))}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{e.name}</span>
                  <span className="block truncate text-xs text-muted">{[e.city || e.venue, after <= 0 ? "the day you arrive" : after === 1 ? "your second day" : `day ${after + 1} of your trip`].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight size={15} className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
