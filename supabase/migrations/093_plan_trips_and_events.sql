-- ============================================================
-- 093: Plan a trip or an event (app 1.3)
--
-- 1. A plan is a trip or an event (kind).
-- 2. A trip's stops: places picked on Google Maps (a country, a town,
--    an island, a hotel), with the countries they're in. country_code
--    stays the first country, so everything built on it keeps working.
-- 3. An event: from the listings (event_key, its page at /upcoming) or
--    one of your own (a wedding, a local race), its details in `event`,
--    and the plan's checklist (tickets, getting there, where to stay).
-- 4. A list's place remembers its Google Maps place ID.
-- ============================================================

alter table public.trip_plans add column if not exists kind text not null default 'trip';
alter table public.trip_plans drop constraint if exists trip_plans_kind_check;
alter table public.trip_plans add constraint trip_plans_kind_check check (kind in ('trip', 'event'));

alter table public.trip_plans add column if not exists title text not null default '';
alter table public.trip_plans drop constraint if exists trip_plans_title_check;
alter table public.trip_plans add constraint trip_plans_title_check check (length(title) <= 200);

-- [{ name, place_id, lat, lng, country_code, scale: country|area|place }]
alter table public.trip_plans add column if not exists stops jsonb not null default '[]'::jsonb;
alter table public.trip_plans drop constraint if exists trip_plans_stops_check;
alter table public.trip_plans add constraint trip_plans_stops_check check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) <= 20);

alter table public.trip_plans add column if not exists countries text[] not null default '{}';

-- An event can be somewhere we don't know the country of; a trip can't.
alter table public.trip_plans alter column country_code drop not null;
alter table public.trip_plans drop constraint if exists trip_plans_trip_country_check;
alter table public.trip_plans add constraint trip_plans_trip_country_check check (kind = 'event' or country_code is not null);

alter table public.trip_plans add column if not exists event_key text;
alter table public.trip_plans drop constraint if exists trip_plans_event_key_check;
alter table public.trip_plans add constraint trip_plans_event_key_check check (event_key is null or length(event_key) between 1 and 200);

-- { time, venue, city, place_id, lat, lng, category, url, image }
alter table public.trip_plans add column if not exists event jsonb not null default '{}'::jsonb;
-- { tickets, getting_there, stay }: ticked off
alter table public.trip_plans add column if not exists checklist jsonb not null default '{}'::jsonb;

-- One plan per listed event and person.
create unique index if not exists trip_plans_event_idx on public.trip_plans (user_id, event_key) where event_key is not null;

alter table public.trip_plan_places add column if not exists google_place_id text;
alter table public.trip_plan_places drop constraint if exists trip_plan_places_google_place_id_check;
alter table public.trip_plan_places add constraint trip_plan_places_google_place_id_check check (google_place_id is null or length(google_place_id) <= 300);
