-- ============================================================
-- 095: Remove planning (2026-12-06)
--
-- Planning (trip and event plans, planning together) and the Google Maps
-- integration are gone. What stays: "I'm going" on a country (a future
-- trip in trip_plans: country and dates, private, becomes a trip in your
-- world afterwards) and going to an event (event_interest, its page).
--
-- 1. trip_plans: private to its owner again.
-- 2. Planning together: members, votes, questions, chat, invite functions.
-- 3. The plan lists and Google Maps places.
-- ============================================================

-- 1. trip_plans: own only -----------------------------------------
drop policy if exists "trip plans: see" on public.trip_plans;
drop policy if exists "trip plans: add own" on public.trip_plans;
drop policy if exists "trip plans: change" on public.trip_plans;
drop policy if exists "trip plans: remove own" on public.trip_plans;
drop policy if exists "trip plans: own" on public.trip_plans;
create policy "trip plans: own" on public.trip_plans for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop trigger if exists trip_plans_add_owner on public.trip_plans;
drop function if exists public.plan_add_owner();

-- 2. Planning together --------------------------------------------
drop function if exists public.invite_to_plan(uuid, uuid);
drop function if exists public.answer_plan_invite(uuid, boolean);
drop function if exists public.plan_invite_code(uuid);
drop function if exists public.plan_preview(text);
drop function if exists public.request_plan_join(text);
drop function if exists public.answer_plan_request(uuid, uuid, boolean);
drop function if exists private.plan_label(uuid);

drop table if exists public.plan_messages;
drop table if exists public.plan_poll_votes;
drop table if exists public.plan_polls;
drop table if exists public.plan_votes;

-- 3. Plan lists and Google Maps places -----------------------------
drop table if exists public.trip_plan_places;
drop table if exists public.google_saved_places;
drop table if exists public.google_imports;

drop table if exists public.plan_members;
drop function if exists private.on_plan(uuid);
drop function if exists private.sees_plan(uuid);

alter table public.trip_plans drop column if exists invite_code;

-- Plans made for events (now: "I'm going" on the event's page instead).
delete from public.trip_plans where kind = 'event';

-- Notifications from planning together.
delete from public.notifications where kind in ('plan_invite', 'plan_join_request', 'plan_joined');
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'follow_request', 'follow_accepted', 'question', 'answer', 'invite_joined', 'collab_invite', 'collab_accepted', 'collab_request'));
alter table public.notifications drop constraint if exists notifications_target_kind_check;
alter table public.notifications add constraint notifications_target_kind_check
  check (target_kind in ('country', 'event', 'question', 'trip'));
