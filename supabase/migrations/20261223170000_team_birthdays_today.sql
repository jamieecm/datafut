create table if not exists private.player_birthdays (
  player_id uuid primary key references public.team_players(id) on delete cascade,
  birth_month smallint not null,
  birth_day smallint not null,
  source_url text not null,
  verified_at timestamptz not null default now(),
  check (make_date(2000,birth_month,birth_day) is not null)
);
alter table private.player_birthdays enable row level security;
revoke all on private.player_birthdays from public, anon, authenticated;

-- No date parameter: members can only see today's active teammates.
create or replace function private.birthday_players_today()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id
  from private.player_birthdays b
  join public.team_players p on p.id = b.player_id
  join public.profiles viewer on viewer.team_id = p.team_id
  where viewer.id = (select auth.uid()) and viewer.onboarding_completed and p.is_active
    and b.birth_month = extract(month from now() at time zone 'America/Santiago')
    and b.birth_day = extract(day from now() at time zone 'America/Santiago')
$$;
revoke all on function private.birthday_players_today() from public, anon;
grant execute on function private.birthday_players_today() to authenticated;

create or replace function public.team_birthdays_today()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'until', ((now() at time zone 'America/Santiago')::date + 1)::timestamp at time zone 'America/Santiago',
    'players', coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'full_name',p.full_name,'profile_id',p.profile_id
    ) order by p.full_name), '[]'::jsonb)
  ) from public.team_players p where p.id in (select private.birthday_players_today())
$$;
revoke all on function public.team_birthdays_today() from public, anon;
grant execute on function public.team_birthdays_today() to authenticated;
