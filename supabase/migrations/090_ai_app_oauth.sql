-- ============================================================
-- ExpandiaX in ChatGPT and Claude (the MCP server at /mcp).
--
-- ChatGPT and Claude connect to a person's ExpandiaX through OAuth 2.1:
-- the app registers itself (oauth_clients), the person signs in and allows
-- it (a one-time code, oauth_codes), and the app gets an access token and a
-- refresh token (oauth_tokens) to read that person's world. Read-only.
-- Only hashes of codes and tokens are stored. Removing a connection (or the
-- account) removes its tokens.
--
-- Only the server (service role) reads or writes these tables: no policies.
-- ============================================================

-- Apps that registered themselves (Dynamic Client Registration), or that
-- identify with a client ID metadata document (id is then that URL).
create table if not exists public.oauth_clients (
  id text primary key,
  name text,
  redirect_uris text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- One-time codes from the consent screen, good for 10 minutes.
create table if not exists public.oauth_codes (
  code_hash text primary key,
  client_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text,
  resource text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- A connection: its access token (1 hour) and refresh token (rotated on use).
create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null,
  client_name text,
  access_hash text not null unique,
  refresh_hash text unique,
  scope text,
  resource text,
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists oauth_tokens_user_idx on public.oauth_tokens (user_id);

alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;
