import { NotificationsSeen } from "@/components/NotificationsSeen";
import { TurnOnNotifications } from "@/components/TurnOnNotifications";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Clock, Heart, HelpCircle, MessageCircle, MessagesSquare, PartyPopper, Plane, UserCheck, UserPlus, Users } from "lucide-react";
import { AddRequesterButton, CollabInviteActions } from "@/components/CollabInviteActions";
import { MomentInviteCard } from "@/components/MomentInviteCard";
import { findOwnMatch } from "@/lib/companions";
import { invitePreview } from "@/lib/invitePreview";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { EmptyState } from "@/components/EmptyState";
import { FollowRequestActions } from "@/components/FollowRequestActions";
import { FollowButton } from "@/components/FollowButton";
import { countryByCode } from "@/lib/countries";
import { formatRelative } from "@/lib/utils";
import type { NotificationWithActor, ProfileVisibility } from "@/lib/types";

export const metadata = { title: "Notifications" };

const ICONS = {
  like: Heart,
  comment: MessageCircle,
  follow: UserPlus,
  follow_request: Clock,
  follow_accepted: UserCheck,
  question: HelpCircle,
  answer: MessagesSquare,
  invite_joined: PartyPopper,
  collab_invite: Users,
  collab_accepted: Users,
  collab_request: Users,
  plan_invite: Plane,
  plan_join_request: Plane,
  plan_joined: Plane,
};

export default async function NotificationsPage() {
  const supabase = createClient();
  const user = await getAuthUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await supabase.from("profiles").select("username").eq("id", user.id).single();
  if (!profile) redirect("/sign-in");
  const username = profile.username;

  const { data: rows } = await supabase
    .from("notifications")
    .select("*, actor:profiles!notifications_actor_id_fkey(username, display_name, avatar_url, visibility)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const notifications = (rows ?? []) as NotificationWithActor[];

  // Opening this page reads them all: every unread one (not just the 50
  // shown), so the bell's count goes. The ones that were new still look new
  // here this time (they were read in above, before this).
  await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);

  const countryIds = notifications.filter((n) => n.target_kind === "country" && n.target_id).map((n) => n.target_id!);
  const eventIds = notifications.filter((n) => n.target_kind === "event" && n.target_id).map((n) => n.target_id!);
  const questionIds = notifications.filter((n) => n.target_kind === "question" && n.target_id).map((n) => n.target_id!);
  const [{ data: countryRows }, { data: eventRows }, { data: questionRows }] = await Promise.all([
    countryIds.length
      ? supabase.from("visited_countries").select("id, country_code, country_name").in("id", countryIds)
      : Promise.resolve({ data: [] as { id: string; country_code: string; country_name: string }[] }),
    eventIds.length
      ? supabase.from("events").select("id, title").in("id", eventIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    questionIds.length
      ? supabase.from("place_questions").select("id, country_code").in("id", questionIds)
      : Promise.resolve({ data: [] as { id: string; country_code: string }[] }),
  ]);
  const questionById = new Map((questionRows ?? []).map((r) => [r.id, r]));

  // Shared trips and events (migration 075): what each invitation is about,
  // and which invitations are still open (to accept or decline).
  const tripIds = notifications.filter((n) => n.target_kind === "trip" && n.target_id).map((n) => n.target_id!);
  const collabEventIds = notifications.filter((n) => n.kind.startsWith("collab_") && n.target_kind === "event" && n.target_id).map((n) => n.target_id!);
  const [{ data: tripRows }, { data: collabEventRows }, { data: openInvites }] = await Promise.all([
    tripIds.length
      ? supabase.from("country_visits").select("id, title, kind, visited_countries!inner(user_id, country_code, country_name)").in("id", tripIds)
      : Promise.resolve({ data: [] as unknown[] }),
    collabEventIds.length ? supabase.from("events").select("id, title, user_id").in("id", collabEventIds) : Promise.resolve({ data: [] as unknown[] }),
    supabase.from("post_collaborators").select("id, kind, target_id").eq("user_id", user.id).eq("status", "invited"),
  ]);
  type TripRow = { id: string; title: string; kind: string; visited_countries: { user_id: string; country_code: string; country_name: string } | { user_id: string; country_code: string; country_name: string }[] };
  const tripById = new Map(((tripRows ?? []) as TripRow[]).map((r) => [r.id, { ...r, vc: Array.isArray(r.visited_countries) ? r.visited_countries[0] : r.visited_countries }]));
  const collabEventById = new Map(((collabEventRows ?? []) as { id: string; title: string; user_id: string }[]).map((r) => [r.id, r]));
  const openInvite = new Map(((openInvites ?? []) as { id: string; kind: string; target_id: string }[]).map((r) => [`${r.kind}:${r.target_id}`, r.id]));
  // Each open invitation as a card (its cover, blurred), and your own log of the same trip or event, if any.
  const inviteExtras = new Map<string, { preview: Awaited<ReturnType<typeof invitePreview>>; match: Awaited<ReturnType<typeof findOwnMatch>> }>(
    await Promise.all(
      ((openInvites ?? []) as { kind: "trip" | "event"; target_id: string }[]).slice(0, 6).map(async (r) => {
        const [preview, match] = await Promise.all([invitePreview(supabase, r.kind, r.target_id), findOwnMatch(supabase, user.id, r.kind, r.target_id)]);
        return [`${r.kind}:${r.target_id}`, { preview, match }] as const;
      })
    )
  );
  const countryById = new Map((countryRows ?? []).map((r) => [r.id, r]));
  const eventById = new Map((eventRows ?? []).map((r) => [r.id, r]));

  // A follow_request notification stays forever, but the request itself
  // gets deleted the moment it's accepted or declined — only show the
  // Accept/Decline buttons for ones that are still actually pending.
  const { data: pendingRequests } = await supabase.from("follow_requests").select("requester_id").eq("target_id", user.id);
  const pendingRequesterIds = new Set((pendingRequests ?? []).map((r) => r.requester_id));

  // "Follow back" for people who follow you now and you don't follow yet -
  // on their newest notification only.
  const followerIds = [...new Set(notifications.filter((n) => n.kind === "follow" || n.kind === "follow_request").map((n) => n.actor_id))];
  const [{ data: theirs }, { data: mine }, { data: asked }] = followerIds.length
    ? await Promise.all([
        supabase.from("follows").select("follower_id").eq("followee_id", user.id).in("follower_id", followerIds),
        supabase.from("follows").select("followee_id").eq("follower_id", user.id).in("followee_id", followerIds),
        supabase.from("follow_requests").select("target_id").eq("requester_id", user.id).in("target_id", followerIds),
      ])
    : [{ data: [] as { follower_id: string }[] }, { data: [] as { followee_id: string }[] }, { data: [] as { target_id: string }[] }];
  const followsMe = new Set((theirs ?? []).map((r) => r.follower_id));
  const iFollow = new Set((mine ?? []).map((r) => r.followee_id));
  const iAsked = new Set((asked ?? []).map((r) => r.target_id));
  const offerBack = new Set<string>();
  const backOn = new Set<string>();
  for (const n of notifications) {
    if ((n.kind === "follow" || n.kind === "follow_request") && followsMe.has(n.actor_id) && !iFollow.has(n.actor_id) && !backOn.has(n.actor_id)) {
      backOn.add(n.actor_id);
      offerBack.add(n.id);
    }
  }

  function target(n: NotificationWithActor): { label: string; href: string } | null {
    // A plan: its name was written into the notification (it's private, so not looked up here).
    if (n.target_kind === "plan" && n.target_id) return { label: n.comment_body || "a plan", href: `/plans/${n.target_id}` };
    if (n.target_kind === "country" && n.target_id) {
      const c = countryById.get(n.target_id);
      if (!c) return null;
      const meta = countryByCode(c.country_code);
      return { label: `${meta?.flag ?? ""} ${c.country_name}`, href: `/u/${username}/countries/${c.country_code.toLowerCase()}` };
    }
    if (n.target_kind === "event" && n.target_id) {
      const e = eventById.get(n.target_id);
      if (!e) return null;
      return { label: e.title, href: `/u/${username}/events/${n.target_id}` };
    }
    // A shared trip: yours (someone accepted) opens in My World; someone else's on their page.
    if (n.target_kind === "trip" && n.target_id) {
      const tr = tripById.get(n.target_id);
      if (!tr?.vc) return null;
      const meta = countryByCode(tr.vc.country_code);
      const label = tr.title?.trim() || `${tr.kind === "lived" ? "Lived in" : "Trip to"} ${tr.vc.country_name}`;
      const href =
        tr.vc.user_id === user!.id || n.kind === "collab_accepted" || n.kind === "collab_request"
          ? `/my-world/${tr.vc.country_code.toLowerCase()}/visits/${n.target_id}`
          : `/u/${n.actor?.username ?? username}/trips/${n.target_id}`;
      return { label: `${meta?.flag ?? ""} ${label}`.trim(), href };
    }
    if (n.kind.startsWith("collab_") && n.target_kind === "event" && n.target_id) {
      const ev = collabEventById.get(n.target_id);
      if (!ev) return null;
      return { label: ev.title, href: n.kind === "collab_accepted" || n.kind === "collab_request" ? `/u/${username}/events/${n.target_id}` : `/u/${n.actor?.username ?? username}/events/${n.target_id}` };
    }
    if (n.target_kind === "question" && n.target_id) {
      const q = questionById.get(n.target_id);
      const meta = q ? countryByCode(q.country_code) : null;
      if (!meta) return null;
      return { label: `${meta.flag} ${meta.name}`, href: `/explore/country/${meta.code.toLowerCase()}#q-${n.target_id}` };
    }
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <NotificationsSeen />
      <p className="eyebrow">Notifications</p>
      <h1 className="mt-2 text-3xl md:text-4xl">What&rsquo;s happened lately.</h1>
      {/* In the app with notifications off: how to turn them on. */}
      <TurnOnNotifications userId={user.id} className="mt-5" />

      {notifications.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Quiet for now."
            body="Likes, comments and new followers will show up here."
          />
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line">
          {notifications.map((n) => {
            const Icon = ICONS[n.kind];
            const t = target(n);
            const actor = n.actor;
            const actorHref = actor ? `/u/${actor.username}` : "#";
            const actorName = actor?.display_name ?? "Someone";
            // Where tapping the notification takes you: the post (straight to
            // its comments for a comment), the question, or the person.
            const rowHref =
              n.kind === "comment" && n.target_kind === "event" && t ? `${t.href}#comments` : t ? t.href : (n.kind.startsWith("follow") || n.kind === "invite_joined") && actor ? actorHref : null;

            let text: React.ReactNode;
            if (n.kind === "follow") {
              text = <>started following you</>;
            } else if (n.kind === "follow_request") {
              text = <>wants to follow you</>;
            } else if (n.kind === "follow_accepted") {
              text = <>accepted your follow request</>;
            } else if (n.kind === "collab_invite") {
              text = (
                <>
                  {openInvite.has(`${n.target_kind}:${n.target_id}`) ? (
                    <>wants to share a memory with you</>
                  ) : (
                    <>
                      added you to {n.target_kind === "trip" ? "their trip" : "their event"}{" "}
                      {t ? <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link> : ""}
                    </>
                  )}
                </>
              );
            } else if (n.kind === "collab_request") {
              text = (
                <>
                  {n.target_kind === "trip" ? "was with you on" : "went with you to"}{" "}
                  {t ? <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link> : n.target_kind === "trip" ? "your trip" : "your event"} and asks to be added
                </>
              );
            } else if (n.kind === "collab_accepted") {
              text = (
                <>
                  accepted, and is now on {t ? <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link> : n.target_kind === "trip" ? "your trip" : "your event"}
                </>
              );
            } else if (n.kind === "plan_invite" || n.kind === "plan_join_request" || n.kind === "plan_joined") {
              const plan = t ? <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link> : "a plan";
              text = n.kind === "plan_invite" ? <>invited you to plan {plan} together</> : n.kind === "plan_join_request" ? <>asks to plan {plan} with you</> : <>is planning {plan} with you now</>;
            } else if (n.kind === "invite_joined") {
              text = <>joined ExpandiaX with your invite 🎉 You now follow each other.</>;
            } else if (n.kind === "question" || n.kind === "answer") {
              text = (
                <>
                  {n.kind === "question" ? "asks about" : "answered your question about"}{" "}
                  {t ? <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link> : "a place"}
                  {n.comment_body && <span className="block italic text-muted">&ldquo;{n.comment_body}&rdquo;</span>}
                </>
              );
            } else if (n.kind === "like") {
              text = t ? (
                <>
                  liked your {n.target_kind === "country" ? "trip to" : "event"}{" "}
                  <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link>
                </>
              ) : (
                <>liked something you posted</>
              );
            } else {
              text = t ? (
                <>
                  commented on{" "}
                  <Link href={t.href} className="font-medium text-ink hover:text-accent">{t.label}</Link>
                  {n.comment_body && <span className="block italic text-muted">&ldquo;{n.comment_body}&rdquo;</span>}
                </>
              ) : (
                <>commented: &ldquo;{n.comment_body}&rdquo;</>
              );
            }

            return (
              <li key={n.id} className={`relative flex items-start gap-3 py-4 ${!n.read ? "bg-accent-soft/40" : ""}`}>
                {/* The whole row opens it; the name, photo and buttons above it keep their own taps. */}
                {rowHref && <Link href={rowHref} aria-label={`Open: ${actorName}`} className="absolute inset-0 z-0" />}
                <div className="relative z-10 shrink-0">
                  <Link
                    href={actorHref}
                    aria-label={actorName}
                    className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-line bg-raised font-serif text-sm text-muted"
                  >
                    {actor?.avatar_url ? (
                      <Image src={actor.avatar_url} alt="" width={40} height={40} className="h-full w-full object-cover" />
                    ) : (
                      actorName.charAt(0)
                    )}
                  </Link>
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-canvas bg-surface text-accent">
                    <Icon size={11} className={n.kind === "like" ? "fill-accent" : undefined} />
                  </span>
                </div>
                <div className="pointer-events-none min-w-0 flex-1 [&_a]:pointer-events-auto [&_a]:relative [&_a]:z-10 [&_button]:pointer-events-auto [&_button]:relative [&_button]:z-10">
                  <p className="text-sm leading-relaxed">
                    <Link href={actorHref} className="font-medium hover:text-accent">{actorName}</Link>{" "}
                    {text}
                  </p>
                  <p className="mt-1 text-xs text-muted">{formatRelative(n.created_at)}</p>
                  {n.kind === "collab_invite" && n.target_id && openInvite.has(`${n.target_kind}:${n.target_id}`) && (
                    <div className="mt-2">
                      <MomentInviteCard
                        compact
                        cover={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.cover ?? null}
                        inviter={actorName}
                        inviterAvatar={actor?.avatar_url}
                        title={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.title ?? t?.label ?? ""}
                        when={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.when ?? ""}
                        place={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.place}
                        photos={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.photos}
                        flag={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.preview?.flag}
                      >
                        <CollabInviteActions
                          compact
                          collabId={openInvite.get(`${n.target_kind}:${n.target_id}`)!}
                          kind={n.target_kind === "trip" ? "trip" : "event"}
                          ownerName={actorName}
                          countryCode={n.target_kind === "trip" ? tripById.get(n.target_id)?.vc?.country_code : null}
                          match={inviteExtras.get(`${n.target_kind}:${n.target_id}`)?.match ?? null}
                          openHref={t?.href ?? "/notifications"}
                        />
                      </MomentInviteCard>
                    </div>
                  )}
                  {n.kind === "collab_request" && n.target_id && n.actor_id && (
                    <AddRequesterButton kind={n.target_kind === "trip" ? "trip" : "event"} targetId={n.target_id} userId={n.actor_id} name={actorName} />
                  )}
                  {n.kind === "follow_request" && pendingRequesterIds.has(n.actor_id) && (
                    <FollowRequestActions requesterId={n.actor_id} />
                  )}
                  {offerBack.has(n.id) && (
                    <div className="mt-2">
                      <FollowButton
                        targetId={n.actor_id}
                        visibility={((actor as { visibility?: ProfileVisibility } | null)?.visibility ?? "public")}
                        initialFollowing={false}
                        initialRequested={iAsked.has(n.actor_id)}
                        back
                        compact
                        refresh={false}
                      />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
