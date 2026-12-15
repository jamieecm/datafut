-- The primary position remains in profiles.position. Store up to two extras here.
alter table public.profiles
  add column if not exists secondary_positions text[] not null default '{}';
