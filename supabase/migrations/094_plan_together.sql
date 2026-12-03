-- ============================================================
-- 094: Plan together (app 1.3)
--
-- A plan can be shared: friends you invite (or who ask with the plan's
-- link and you say yes) see it, add ideas, vote, ask the group, chat and
-- shape the days. Only the owner can remove the plan.
--
-- 1. plan_members: everyone on a plan, the owner too (joined, invited,
--    or asked to join), whether they have a ticket (events), and their
--    own "welcome home" (the trip in their own world).
-- 2. Who sees and changes a plan and its list: its members.
-- 3. Ideas get votes (♥) and a place in the days (day, position).
-- 4. Group questions with votes, and the plan's chat.
-- 5. Invites, the link, asking to join, answering: functions only.
-- 6. Notifications: invited, asks to join, joined.
-- ============================================================

-- 1. Members ----------------------------------------------------
create table if not exists public.plan_members (
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('joined', 'invited', 'requested')),
  invited_by uuid references public.profiles (id) on delete set null,
  has_ticket boolean not null default false,
  became_visit_id uuid references public.country_visits (id) on delete set null,
  welcome_sent_at timestamptz,
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  primary key (plan_id, user_id)
);
create index if not exists plan_members_user_idx on public.plan_members (user_id, status);

-- The owner is a member from the start (and every plan made before this).
create or replace function public.plan_add_owner()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.plan_members (plan_id, user_id, status, joined_at) values (new.id, new.user_id, 'joined', now())
  on conflict (plan_id, user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists trip_plans_add_owner on public.trip_plans;
create trigger trip_plans_add_owner after insert on public.trip_plans for each row execute function public.plan_add_owner();

insert into public.plan_members (plan_id, user_id, status, joined_at)
select id, user_id, 'joined', created_at from public.trip_plans
on conflict (plan_id, user_id) do nothing;

-- A plan's owner never changes.
create or replace function public.plan_keep_owner()
returns trigger language plpgsql
as $$
begin
  if new.user_id <> old.user_id then raise exception 'plan owner cannot change'; end if;
  return new;
end;
$$;
drop trigger if exists trip_plans_keep_owner on public.trip_plans;
create trigger trip_plans_keep_owner before update on public.trip_plans for each row execute function public.plan_keep_owner();

-- Whether the person asking is on the plan (joined), or invited to it.
create or replace function private.on_plan(p_plan uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.plan_members where plan_id = p_plan and user_id = auth.uid() and status = 'joined');
$$;
create or replace function private.sees_plan(p_plan uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.plan_members where plan_id = p_plan and user_id = auth.uid() and status in ('joined', 'invited'));
$$;
revoke all on function private.on_plan(uuid) from public;
revoke all on function private.sees_plan(uuid) from public;
grant execute on function private.on_plan(uuid) to authenticated;
grant execute on function private.sees_plan(uuid) to authenticated;

alter table public.plan_members enable row level security;
drop policy if exists "plan members: see" on public.plan_members;
create policy "plan members: see" on public.plan_members for select
  using (user_id = auth.uid() or private.sees_plan(plan_id));
-- Your own row: your ticket, your own trip afterwards. Joining and
-- inviting go through the functions below.
drop policy if exists "plan members: change own" on public.plan_members;
create policy "plan members: change own" on public.plan_members for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.plan_members from authenticated;
grant update (has_ticket, became_visit_id, welcome_sent_at) on public.plan_members to authenticated;
-- Leave a plan, or (the owner) take someone off it.
drop policy if exists "plan members: leave or remove" on public.plan_members;
create policy "plan members: leave or remove" on public.plan_members for delete
  using (
    (user_id = auth.uid() and not exists (select 1 from public.trip_plans p where p.id = plan_id and p.user_id = auth.uid()))
    or exists (select 1 from public.trip_plans p where p.id = plan_id and p.user_id = auth.uid() and plan_members.user_id <> p.user_id)
  );

-- 2. Plans and their lists, for their members ------------------
alter table public.trip_plans add column if not exists invite_code text unique;

drop policy if exists "trip plans: own" on public.trip_plans;
drop policy if exists "trip plans: see" on public.trip_plans;
create policy "trip plans: see" on public.trip_plans for select
  using (user_id = auth.uid() or private.sees_plan(id));
drop policy if exists "trip plans: add own" on public.trip_plans;
create policy "trip plans: add own" on public.trip_plans for insert with check (user_id = auth.uid());
drop policy if exists "trip plans: change" on public.trip_plans;
create policy "trip plans: change" on public.trip_plans for update
  using (user_id = auth.uid() or private.on_plan(id)) with check (user_id = auth.uid() or private.on_plan(id));
drop policy if exists "trip plans: remove own" on public.trip_plans;
create policy "trip plans: remove own" on public.trip_plans for delete using (user_id = auth.uid());

drop policy if exists "trip plan places: own" on public.trip_plan_places;
drop policy if exists "trip plan places: see" on public.trip_plan_places;
create policy "trip plan places: see" on public.trip_plan_places for select using (private.sees_plan(plan_id));
drop policy if exists "trip plan places: add" on public.trip_plan_places;
create policy "trip plan places: add" on public.trip_plan_places for insert with check (user_id = auth.uid() and private.on_plan(plan_id));
drop policy if exists "trip plan places: change" on public.trip_plan_places;
create policy "trip plan places: change" on public.trip_plan_places for update using (private.on_plan(plan_id)) with check (private.on_plan(plan_id));
drop policy if exists "trip plan places: remove" on public.trip_plan_places;
create policy "trip plan places: remove" on public.trip_plan_places for delete using (private.on_plan(plan_id));

-- 3. Votes and days ---------------------------------------------
alter table public.trip_plan_places add column if not exists day date;
alter table public.trip_plan_places add column if not exists position integer not null default 0;

create table if not exists public.plan_votes (
  place_id uuid not null references public.trip_plan_places (id) on delete cascade,
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (place_id, user_id)
);
create index if not exists plan_votes_plan_idx on public.plan_votes (plan_id);
alter table public.plan_votes enable row level security;
drop policy if exists "plan votes: see" on public.plan_votes;
create policy "plan votes: see" on public.plan_votes for select using (private.sees_plan(plan_id));
drop policy if exists "plan votes: add own" on public.plan_votes;
create policy "plan votes: add own" on public.plan_votes for insert
  with check (user_id = auth.uid() and private.on_plan(plan_id) and exists (select 1 from public.trip_plan_places x where x.id = place_id and x.plan_id = plan_votes.plan_id));
drop policy if exists "plan votes: remove own" on public.plan_votes;
create policy "plan votes: remove own" on public.plan_votes for delete using (user_id = auth.uid());

-- 4. Group questions and chat ----------------------------------
create table if not exists public.plan_polls (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  question text not null check (length(trim(question)) between 1 and 200),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  created_at timestamptz not null default now()
);
create index if not exists plan_polls_plan_idx on public.plan_polls (plan_id, created_at desc);
alter table public.plan_polls enable row level security;
drop policy if exists "plan polls: see" on public.plan_polls;
create policy "plan polls: see" on public.plan_polls for select using (private.sees_plan(plan_id));
drop policy if exists "plan polls: ask" on public.plan_polls;
create policy "plan polls: ask" on public.plan_polls for insert with check (user_id = auth.uid() and private.on_plan(plan_id));
drop policy if exists "plan polls: remove own" on public.plan_polls;
create policy "plan polls: remove own" on public.plan_polls for delete using (user_id = auth.uid());

create table if not exists public.plan_poll_votes (
  poll_id uuid not null references public.plan_polls (id) on delete cascade,
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  choice integer not null check (choice between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
alter table public.plan_poll_votes enable row level security;
drop policy if exists "plan poll votes: see" on public.plan_poll_votes;
create policy "plan poll votes: see" on public.plan_poll_votes for select using (private.sees_plan(plan_id));
drop policy if exists "plan poll votes: add own" on public.plan_poll_votes;
create policy "plan poll votes: add own" on public.plan_poll_votes for insert
  with check (user_id = auth.uid() and private.on_plan(plan_id) and exists (select 1 from public.plan_polls x where x.id = poll_id and x.plan_id = plan_poll_votes.plan_id));
drop policy if exists "plan poll votes: change own" on public.plan_poll_votes;
create policy "plan poll votes: change own" on public.plan_poll_votes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "plan poll votes: remove own" on public.plan_poll_votes;
create policy "plan poll votes: remove own" on public.plan_poll_votes for delete using (user_id = auth.uid());

create table if not exists public.plan_messages (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists plan_messages_plan_idx on public.plan_messages (plan_id, created_at desc);
alter table public.plan_messages enable row level security;
drop policy if exists "plan messages: see" on public.plan_messages;
create policy "plan messages: see" on public.plan_messages for select using (private.on_plan(plan_id));
drop policy if exists "plan messages: write" on public.plan_messages;
create policy "plan messages: write" on public.plan_messages for insert with check (user_id = auth.uid() and private.on_plan(plan_id));
drop policy if exists "plan messages: remove own" on public.plan_messages;
create policy "plan messages: remove own" on public.plan_messages for delete using (user_id = auth.uid());

-- 5. Inviting and joining --------------------------------------
-- What a plan is called in a notification: the event, the first stop, the towns or the country.
create or replace function private.plan_label(p_plan uuid)
returns text language sql stable security definer set search_path = public
as $$
  select left(coalesce(nullif(case when kind = 'event' then title end, ''), nullif(stops -> 0 ->> 'name', ''), nullif(places, ''), country_code, 'a plan'), 120)
  from public.trip_plans where id = p_plan;
$$;

-- Invite someone you follow or who follows you (or anyone who asked).
create or replace function public.invite_to_plan(p_plan uuid, p_user uuid)
returns text language plpgsql security definer set search_path = public
as $$
declare
  had text;
begin
  if not private.on_plan(p_plan) then raise exception 'not on this plan'; end if;
  if p_user = auth.uid() or private.is_blocked_between(auth.uid(), p_user) then return 'not_allowed'; end if;
  select status into had from public.plan_members where plan_id = p_plan and user_id = p_user;
  if had = 'joined' or had = 'invited' then return had; end if;
  if had = 'requested' then
    update public.plan_members set status = 'joined', joined_at = now(), invited_by = auth.uid() where plan_id = p_plan and user_id = p_user;
    insert into public.notifications (user_id, actor_id, kind, target_kind, target_id, comment_body) values (p_user, auth.uid(), 'plan_joined', 'plan', p_plan, private.plan_label(p_plan));
    return 'joined';
  end if;
  if not exists (select 1 from public.follows where (follower_id = auth.uid() and followee_id = p_user) or (follower_id = p_user and followee_id = auth.uid())) then
    return 'not_allowed';
  end if;
  insert into public.plan_members (plan_id, user_id, status, invited_by) values (p_plan, p_user, 'invited', auth.uid());
  insert into public.notifications (user_id, actor_id, kind, target_kind, target_id, comment_body) values (p_user, auth.uid(), 'plan_invite', 'plan', p_plan, private.plan_label(p_plan));
  return 'invited';
end;
$$;

-- Yes or no to an invitation.
create or replace function public.answer_plan_invite(p_plan uuid, p_join boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare
  by_whom uuid;
begin
  select invited_by into by_whom from public.plan_members where plan_id = p_plan and user_id = auth.uid() and status = 'invited';
  if not found then return; end if;
  if p_join then
    update public.plan_members set status = 'joined', joined_at = now() where plan_id = p_plan and user_id = auth.uid();
    if by_whom is not null then
      insert into public.notifications (user_id, actor_id, kind, target_kind, target_id, comment_body) values (by_whom, auth.uid(), 'plan_joined', 'plan', p_plan, private.plan_label(p_plan));
    end if;
  else
    delete from public.plan_members where plan_id = p_plan and user_id = auth.uid();
  end if;
end;
$$;

-- The plan's link: made once, for its members to share.
create or replace function public.plan_invite_code(p_plan uuid)
returns text language plpgsql security definer set search_path = public
as $$
declare
  code text;
begin
  if not private.on_plan(p_plan) then raise exception 'not on this plan'; end if;
  select invite_code into code from public.trip_plans where id = p_plan;
  if code is null then
    code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 14);
    update public.trip_plans set invite_code = code where id = p_plan;
  end if;
  return code;
end;
$$;

-- What someone opening the link sees before asking: never the list itself.
create or replace function public.plan_preview(p_code text)
returns table (plan_id uuid, kind text, label text, country_code text, start_date date, end_date date, owner_name text, owner_avatar text, members bigint, my_status text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.kind, private.plan_label(p.id), p.country_code, p.start_date, p.end_date, o.display_name, o.avatar_url,
    (select count(*) from public.plan_members m where m.plan_id = p.id and m.status = 'joined'),
    (select m.status from public.plan_members m where m.plan_id = p.id and m.user_id = auth.uid())
  from public.trip_plans p join public.profiles o on o.id = p.user_id
  where p.invite_code = p_code and p_code is not null and not private.is_blocked_between(auth.uid(), p.user_id);
$$;

-- Ask to join with the link: the plan's members say yes or no.
create or replace function public.request_plan_join(p_code text)
returns text language plpgsql security definer set search_path = public
as $$
declare
  pid uuid;
  owner uuid;
  had text;
begin
  select id, user_id into pid, owner from public.trip_plans where invite_code = p_code and p_code is not null;
  if pid is null or private.is_blocked_between(auth.uid(), owner) then return 'not_found'; end if;
  select status into had from public.plan_members where plan_id = pid and user_id = auth.uid();
  if had is not null then
    if had = 'invited' then perform public.answer_plan_invite(pid, true); return 'joined'; end if;
    return had;
  end if;
  insert into public.plan_members (plan_id, user_id, status) values (pid, auth.uid(), 'requested');
  insert into public.notifications (user_id, actor_id, kind, target_kind, target_id, comment_body) values (owner, auth.uid(), 'plan_join_request', 'plan', pid, private.plan_label(pid));
  return 'requested';
end;
$$;

-- A member says yes (or no) to someone who asked.
create or replace function public.answer_plan_request(p_plan uuid, p_user uuid, p_yes boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not private.on_plan(p_plan) then raise exception 'not on this plan'; end if;
  if p_yes then
    update public.plan_members set status = 'joined', joined_at = now(), invited_by = auth.uid() where plan_id = p_plan and user_id = p_user and status = 'requested';
    if found then
      insert into public.notifications (user_id, actor_id, kind, target_kind, target_id, comment_body) values (p_user, auth.uid(), 'plan_joined', 'plan', p_plan, private.plan_label(p_plan));
    end if;
  else
    delete from public.plan_members where plan_id = p_plan and user_id = p_user and status = 'requested';
  end if;
end;
$$;

revoke all on function public.invite_to_plan(uuid, uuid) from public;
revoke all on function public.answer_plan_invite(uuid, boolean) from public;
revoke all on function public.plan_invite_code(uuid) from public;
revoke all on function public.plan_preview(text) from public;
revoke all on function public.request_plan_join(text) from public;
revoke all on function public.answer_plan_request(uuid, uuid, boolean) from public;
grant execute on function public.invite_to_plan(uuid, uuid) to authenticated;
grant execute on function public.answer_plan_invite(uuid, boolean) to authenticated;
grant execute on function public.plan_invite_code(uuid) to authenticated;
grant execute on function public.plan_preview(text) to authenticated;
grant execute on function public.request_plan_join(text) to authenticated;
grant execute on function public.answer_plan_request(uuid, uuid, boolean) to authenticated;

-- 6. Notifications ----------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'follow_request', 'follow_accepted', 'question', 'answer', 'invite_joined', 'collab_invite', 'collab_accepted', 'collab_request', 'plan_invite', 'plan_join_request', 'plan_joined'));
alter table public.notifications drop constraint if exists notifications_target_kind_check;
alter table public.notifications add constraint notifications_target_kind_check
  check (target_kind in ('country', 'event', 'question', 'trip', 'plan'));
