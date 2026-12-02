-- ============================================================
-- Signed-out phones keep their push token, without an account.
-- Signing out (or a phone found signed out) sets device_tokens.user_id
-- to null: the phone no longer gets that account's notifications (likes,
-- "were you there too?", chat…), which all go by user_id, but it still
-- gets general announcements meant for everyone (the "Updates" kind,
-- e.g. a new version). Signing in again links it back (the server does
-- that: a phone row with no account isn't visible to anyone through RLS).
-- ============================================================

alter table public.device_tokens alter column user_id drop not null;
