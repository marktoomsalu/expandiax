-- ============================================================
-- 092: Before you go (app 1.4)
--
-- 1. trip_plans: a trip you're planning (a country, dates, the towns).
--    Private to you. It never counts as "been there" until the trip is
--    over and you add it to your world (became_visit_id).
-- 2. trip_plan_places: the trip's own list (cafés, sights, beaches…),
--    added by you, from Google Maps, from a friend's tip or a suggestion.
-- 3. upcoming_events: what an upcoming event is (a copy of its listing)
--    and its "Good to know" (doors, bags, water bottles, getting there),
--    so it can have its own page. Written by the server only.
-- 4. event_interest gets "going" and "up for company", and when the
--    "it was last night, add your photos" reminder went out.
-- 5. upcoming_event_posts: talk among the people going.
-- 6. google_imports / google_saved_places: places brought in from
--    Google Maps (Data Portability API or a Takeout file), private, only
--    ever used to add to your own trips. Written by the server only.
-- ============================================================

-- 1. Trip plans ------------------------------------------------
create table if not exists public.trip_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  -- The towns or islands, as written: "Naxos, Paros".
  places text not null default '' check (length(places) <= 200),
  start_date date not null,
  end_date date not null,
  -- Set once the trip is over and added to your world.
  became_visit_id uuid references public.country_visits (id) on delete set null,
  -- "Welcome home" went out (or isn't needed any more).
  welcome_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_date - start_date <= 366)
);
create index if not exists trip_plans_user_idx on public.trip_plans (user_id, start_date);
create index if not exists trip_plans_welcome_idx on public.trip_plans (end_date) where welcome_sent_at is null;

alter table public.trip_plans enable row level security;
drop policy if exists "trip plans: own" on public.trip_plans;
create policy "trip plans: own" on public.trip_plans for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. The trip's list -------------------------------------------
create table if not exists public.trip_plan_places (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.trip_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  category text not null default 'place'
    check (category in ('sight', 'food', 'cafe', 'drink', 'nature', 'beach', 'activity', 'shop', 'stay', 'place')),
  address text not null default '' check (length(address) <= 300),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  note text not null default '' check (length(note) <= 500),
  source text not null default 'you' check (source in ('you', 'google', 'tip', 'suggestion', 'link')),
  -- "Want to go", "Anna's tip", "Wikivoyage"…
  source_label text not null default '' check (length(source_label) <= 80),
  url text check (url is null or (url ~ '^https://' and length(url) <= 1000)),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists trip_plan_places_plan_idx on public.trip_plan_places (plan_id, created_at);
-- The same place isn't listed twice (an import run again, a tip added twice).
create unique index if not exists trip_plan_places_unique_idx on public.trip_plan_places (plan_id, lower(trim(name)));

alter table public.trip_plan_places enable row level security;
drop policy if exists "trip plan places: own" on public.trip_plan_places;
create policy "trip plan places: own" on public.trip_plan_places for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.trip_plans p where p.id = plan_id and p.user_id = auth.uid())
  );

-- 3. Upcoming events -------------------------------------------
create table if not exists public.upcoming_events (
  -- The listing's id at its source ("tm-…", "fienta-…"), as event_interest uses.
  event_key text primary key check (length(event_key) between 1 and 200),
  name text not null check (length(trim(name)) between 1 and 200),
  event_date date not null,
  start_time text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),
  venue text not null default '' check (length(venue) <= 200),
  city text not null default '' check (length(city) <= 100),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  category text not null default 'other' check (category in ('music', 'festival', 'sport', 'conference', 'arts', 'other')),
  url text check (url is null or (url ~ '^https://' and length(url) <= 1000)),
  image text check (image is null or (image ~ '^https://' and length(image) <= 1000)),
  -- Good to know: { doors, start, bags, bottles, getting_there, other } (short texts).
  info jsonb not null default '{}'::jsonb,
  -- Who wrote it: 'organiser' (a partner or ExpandiaX) or 'listing' (the ticket site's notes).
  info_from text not null default '' check (info_from in ('', 'organiser', 'listing')),
  info_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists upcoming_events_date_idx on public.upcoming_events (event_date);

alter table public.upcoming_events enable row level security;
drop policy if exists "upcoming events readable" on public.upcoming_events;
create policy "upcoming events readable" on public.upcoming_events for select using (true);

-- 4. Going, company, and the after-reminder --------------------
alter table public.event_interest add column if not exists going boolean not null default false;
alter table public.event_interest add column if not exists wants_company boolean not null default false;
alter table public.event_interest add column if not exists after_nudged_at timestamptz;

drop policy if exists "event interest: change own" on public.event_interest;
create policy "event interest: change own" on public.event_interest for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- How many are going and interested: numbers only, never who.
create or replace function public.upcoming_counts(p_key text)
returns table (going bigint, interested bigint)
language sql stable security definer set search_path = public
as $$
  select count(*) filter (where going), count(*) filter (where not going)
  from public.event_interest where event_key = p_key;
$$;
revoke all on function public.upcoming_counts(text) from public;
grant execute on function public.upcoming_counts(text) to anon, authenticated;

-- Who's up for company: shown only to someone who is going or interested
-- themselves, never to blocked people, whatever their profile's privacy
-- (saying "up for company" is opting in to being seen by fellow goers).
create or replace function public.upcoming_company(p_key text)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.event_interest i
  join public.profiles p on p.id = i.user_id
  where i.event_key = p_key
    and i.wants_company
    and i.user_id <> auth.uid()
    and exists (select 1 from public.event_interest me where me.event_key = p_key and me.user_id = auth.uid())
    and not private.is_blocked_between(auth.uid(), i.user_id)
  order by i.created_at
  limit 30;
$$;
revoke all on function public.upcoming_company(text) from public;
grant execute on function public.upcoming_company(text) to authenticated;

-- 5. Talk ------------------------------------------------------
create table if not exists public.upcoming_event_posts (
  id uuid primary key default gen_random_uuid(),
  event_key text not null references public.upcoming_events (event_key) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  parent_id uuid references public.upcoming_event_posts (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists upcoming_event_posts_key_idx on public.upcoming_event_posts (event_key, created_at);

alter table public.upcoming_event_posts enable row level security;
drop policy if exists "upcoming posts readable" on public.upcoming_event_posts;
create policy "upcoming posts readable" on public.upcoming_event_posts for select
  using (auth.uid() is not null and not private.is_blocked_between(auth.uid(), user_id));
drop policy if exists "upcoming posts: add own" on public.upcoming_event_posts;
create policy "upcoming posts: add own" on public.upcoming_event_posts for insert
  with check (user_id = auth.uid());
drop policy if exists "upcoming posts: remove own" on public.upcoming_event_posts;
create policy "upcoming posts: remove own" on public.upcoming_event_posts for delete
  using (user_id = auth.uid());

-- 6. Google Maps places ----------------------------------------
create table if not exists public.google_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('portability', 'takeout')),
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  -- Data Portability: the archive job and the (encrypted) refresh token to
  -- check on it; both cleared when it's done.
  job_id text,
  token_enc text,
  error text,
  places integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists google_imports_user_idx on public.google_imports (user_id, created_at desc);

alter table public.google_imports enable row level security;
drop policy if exists "google imports: read own" on public.google_imports;
create policy "google imports: read own" on public.google_imports for select using (user_id = auth.uid());

create table if not exists public.google_saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  import_id uuid references public.google_imports (id) on delete set null,
  list_name text not null check (length(list_name) between 1 and 200),
  name text not null check (length(name) between 1 and 300),
  address text not null default '',
  note text not null default '',
  url text,
  lat double precision,
  lng double precision,
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  -- Looked up (lat/lng/country found from its name) once, not every time;
  -- countries it was looked for and not found in.
  looked_up boolean not null default false,
  missed_in text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists google_saved_places_user_idx on public.google_saved_places (user_id, country_code);
create unique index if not exists google_saved_places_unique_idx on public.google_saved_places (user_id, list_name, name, url) nulls not distinct;

alter table public.google_saved_places enable row level security;
drop policy if exists "google places: read own" on public.google_saved_places;
create policy "google places: read own" on public.google_saved_places for select using (user_id = auth.uid());
drop policy if exists "google places: remove own" on public.google_saved_places;
create policy "google places: remove own" on public.google_saved_places for delete using (user_id = auth.uid());
