-- Multi-team foundation for Datafut. Apply this migration in Supabase before
-- inviting teams. Existing profiles remain available and can be assigned to a team.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  logo_url text,
  colors jsonb not null default '["#00CFE8", "#090D09"]'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists team_id uuid references public.teams(id) on delete set null,
  add column if not exists role text not null default 'player'
    check (role in ('owner', 'coach', 'player'));

create index if not exists profiles_team_id_idx on public.profiles(team_id);
alter table public.teams enable row level security;
-- RLS policies do not grant SQL table privileges. Team metadata is public
-- (it is used to resolve team subdomains), so allow reads and keep writes
-- behind the SECURITY DEFINER registration function below.
grant select on table public.teams to anon, authenticated;

-- Move pre-existing profiles into a legacy Academia workspace so current users
-- retain access after multi-team isolation is enabled.
do $$
declare
  v_seed_user uuid;
  v_legacy_team uuid;
begin
  select id into v_seed_user from auth.users order by created_at limit 1;
  if v_seed_user is not null then
    insert into public.teams(name, slug, created_by)
    values ('Academia Fútbol', 'academia', v_seed_user)
    on conflict (slug) do update set name = excluded.name
    returning id into v_legacy_team;
    update public.profiles
      set team_id = v_legacy_team,
          role = case when id = v_seed_user then 'owner' else role end
      where team_id is null;
  end if;
end;
$$;

drop policy if exists "Teams are publicly readable" on public.teams;
create policy "Teams are publicly readable" on public.teams
  for select to anon, authenticated using (true);

create or replace function public.create_team_for_current_user(
  p_name text,
  p_slug text,
  p_logo_url text,
  p_colors jsonb
) returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams;
begin
  if v_user_id is null then raise exception 'Debes iniciar sesión.'; end if;
  if exists (select 1 from public.profiles where id = v_user_id and team_id is not null) then
    raise exception 'Esta cuenta ya pertenece a un equipo.';
  end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
     or p_slug in ('www','app','api','admin','mail','support','help','status','auth','datafut') then
    raise exception 'El subdominio no es válido o está reservado.';
  end if;
  insert into public.teams(name, slug, logo_url, colors, created_by)
  values (trim(p_name), lower(p_slug), nullif(trim(p_logo_url), ''),
          coalesce(p_colors, '["#00CFE8", "#090D09"]'::jsonb), v_user_id)
  returning * into v_team;

  perform set_config('datafut.allow_team_assignment', 'on', true);
  insert into public.profiles(id, nickname, team_id, role, onboarding_completed)
  values (v_user_id, trim(p_name), v_team.id, 'owner', false)
  on conflict (id) do update set team_id = excluded.team_id, role = 'owner';
  return v_team;
end;
$$;

revoke all on function public.create_team_for_current_user(text,text,text,jsonb) from public, anon;
grant execute on function public.create_team_for_current_user(text,text,text,jsonb) to authenticated;

create or replace function public.join_team_for_current_user(p_slug text, p_role text default 'player')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id uuid;
begin
  if v_user_id is null then raise exception 'Debes iniciar sesión.'; end if;
  if p_role not in ('coach','player') then raise exception 'Elige jugador o entrenador.'; end if;
  select id into v_team_id from public.teams where slug = lower(p_slug);
  if v_team_id is null then raise exception 'No encontramos el equipo de este enlace.'; end if;
  if exists (select 1 from public.profiles where id = v_user_id and team_id is not null and team_id <> v_team_id) then
    raise exception 'Tu cuenta ya pertenece a otro equipo.';
  end if;
  perform set_config('datafut.allow_team_assignment', 'on', true);
  insert into public.profiles as existing(id, nickname, team_id, role)
    values (v_user_id, case when p_role = 'coach' then 'Entrenador' else 'Jugador' end, v_team_id, p_role)
    on conflict (id) do update set team_id = excluded.team_id, role = excluded.role
      where existing.team_id is null;
  return v_team_id;
end;
$$;
revoke all on function public.join_team_for_current_user(text,text) from public, anon;
grant execute on function public.join_team_for_current_user(text,text) to authenticated;

create or replace function public.current_datafut_team_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select team_id from public.profiles where id = auth.uid()
$$;
revoke all on function public.current_datafut_team_id() from public, anon;
grant execute on function public.current_datafut_team_id() to authenticated;

create or replace function public.guard_profile_team_assignment()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if (new.team_id is not null or new.role <> 'player')
      and current_setting('datafut.allow_team_assignment', true) is distinct from 'on' then
      raise exception 'El equipo y el rol solo se asignan mediante el flujo de registro.';
    end if;
  elsif old.team_id is distinct from new.team_id
      and current_setting('datafut.allow_team_assignment', true) is distinct from 'on' then
    raise exception 'El equipo y el rol solo se asignan mediante el flujo de registro.';
  elsif old.role is distinct from new.role
      and current_setting('datafut.allow_team_assignment', true) is distinct from 'on' then
    raise exception 'El equipo y el rol solo se asignan mediante el flujo de registro.';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_profile_team_assignment on public.profiles;
create trigger guard_profile_team_assignment
  before insert or update on public.profiles
  for each row execute function public.guard_profile_team_assignment();

alter table public.profiles enable row level security;
drop policy if exists "Profiles limited to own Datafut team" on public.profiles;
drop policy if exists "Team members can read team profiles" on public.profiles;
create policy "Team members can read team profiles" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or team_id = (select public.current_datafut_team_id()));
create policy "Profiles limited to own Datafut team" on public.profiles
  as restrictive for select to authenticated
  using (id = (select auth.uid()) or team_id = (select public.current_datafut_team_id()));

alter table public.player_stats enable row level security;
drop policy if exists "Player stats limited to own Datafut team" on public.player_stats;
drop policy if exists "Team members can read team stats" on public.player_stats;
create policy "Team members can read team stats" on public.player_stats
  for select to authenticated
  using (exists (
    select 1 from public.profiles as p
    where p.id = player_stats.player_id
      and (p.id = (select auth.uid()) or p.team_id = (select public.current_datafut_team_id()))
  ));
create policy "Player stats limited to own Datafut team" on public.player_stats
  as restrictive for select to authenticated
  using (exists (
    select 1 from public.profiles as p
    where p.id = player_stats.player_id
      and (p.id = (select auth.uid()) or p.team_id = (select public.current_datafut_team_id()))
  ));

-- Keep community voting and awards inside each team's member group.
create or replace function public.finalize_player_awards(p_before_week date)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.player_awards (week_start, award_type, winner_id, vote_count)
  with totals as (
    select votes.week_start, votes.award_type, votes.nominee_id,
      profiles.team_id, count(*)::bigint as vote_count
    from public.player_award_votes votes
    join public.profiles profiles on profiles.id = votes.nominee_id
    where votes.week_start < p_before_week
    group by votes.week_start, votes.award_type, votes.nominee_id, profiles.team_id
  ), leaders as (
    select totals.*, max(vote_count) over (
      partition by week_start, award_type, team_id
    ) as highest_vote_count from totals
  )
  select week_start, award_type, nominee_id, vote_count
  from leaders where vote_count = highest_vote_count
  on conflict (week_start, award_type, winner_id) do nothing;
end;
$$;

create or replace function public.get_player_award_candidates(p_award_type text)
returns table(candidate_id uuid, nickname text, "position" text, avatar_url text,
  vote_count bigint, has_voted boolean, is_self boolean, is_winner boolean)
language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id uuid := public.current_datafut_team_id();
  v_week_start date := date_trunc('week', timezone('America/Santiago', now()))::date;
begin
  if v_user_id is null or v_team_id is null then raise exception 'Debes pertenecer a un equipo para consultar la votación.'; end if;
  if p_award_type not in ('expert_player', 'match_player') then raise exception 'Tipo de reconocimiento no válido.'; end if;
  perform public.finalize_player_awards(v_week_start);
  return query
  with vote_summary as (
    select votes.nominee_id, count(*)::bigint as total
    from public.player_award_votes votes
    join public.profiles nominees on nominees.id = votes.nominee_id
    where votes.week_start = v_week_start and votes.award_type = p_award_type
      and nominees.team_id = v_team_id
    group by votes.nominee_id
  ), current_vote as (
    select nominee_id from public.player_award_votes
    where week_start = v_week_start and award_type = p_award_type and voter_id = v_user_id
  ), candidates as (
    select profiles.id, coalesce(nullif(trim(profiles.nickname), ''), 'Jugador') as nickname,
      coalesce(profiles.position, '') as "position", coalesce(profiles.avatar_url, '') as avatar_url,
      coalesce(vote_summary.total, 0)::bigint as vote_count,
      coalesce(current_vote.nominee_id = profiles.id, false) as has_voted,
      profiles.id = v_user_id as is_self
    from public.profiles profiles
    left join vote_summary on vote_summary.nominee_id = profiles.id
    left join current_vote on true
    where profiles.team_id = v_team_id and profiles.onboarding_completed = true
      and profiles.role = 'player'
  ), ranked as (
    select candidates.*, max(vote_count) over () as highest_vote_count from candidates
  )
  select ranked.id, ranked.nickname, ranked."position", ranked.avatar_url, ranked.vote_count,
    ranked.has_voted, ranked.is_self,
    ranked.vote_count > 0 and ranked.vote_count = ranked.highest_vote_count
  from ranked order by ranked.vote_count desc, ranked.nickname asc;
end;
$$;

create or replace function public.get_player_award_status()
returns table(award_type text, week_start date, vote_count bigint, provisional boolean)
language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id uuid := public.current_datafut_team_id();
  v_week_start date := date_trunc('week', timezone('America/Santiago', now()))::date;
begin
  if v_user_id is null or v_team_id is null then raise exception 'Debes pertenecer a un equipo para consultar tus reconocimientos.'; end if;
  perform public.finalize_player_awards(v_week_start);
  return query
  select awards.award_type, awards.week_start, awards.vote_count, false
  from public.player_awards awards where awards.winner_id = v_user_id
  union all
  select votes.award_type, v_week_start, count(*)::bigint, true
  from public.player_award_votes votes
  join public.profiles nominee on nominee.id = votes.nominee_id
  where votes.week_start = v_week_start and votes.nominee_id = v_user_id
    and nominee.team_id = v_team_id
  group by votes.award_type
  having count(*) = (
    select max(counted.total) from (
      select count(*)::bigint as total
      from public.player_award_votes counted_votes
      join public.profiles candidate on candidate.id = counted_votes.nominee_id
      where counted_votes.week_start = v_week_start and counted_votes.award_type = votes.award_type
        and candidate.team_id = v_team_id
      group by counted_votes.nominee_id
    ) counted
  );
end;
$$;

create or replace function public.cast_player_award_vote(p_award_type text, p_nominee_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id uuid := public.current_datafut_team_id();
  v_week_start date := date_trunc('week', timezone('America/Santiago', now()))::date;
begin
  if v_user_id is null or v_team_id is null then raise exception 'Debes pertenecer a un equipo para votar.'; end if;
  if p_award_type not in ('expert_player', 'match_player') then raise exception 'Tipo de reconocimiento no válido.'; end if;
  if p_nominee_id = v_user_id then raise exception 'No puedes votar por tu propio perfil.'; end if;
  if not exists(select 1 from public.profiles where id = p_nominee_id and team_id = v_team_id
    and onboarding_completed = true and role = 'player') then
    raise exception 'El jugador seleccionado no pertenece a tu equipo.';
  end if;
  if not exists(select 1 from public.profiles where id = v_user_id and team_id = v_team_id and role = 'player') then
    raise exception 'Solo los jugadores del equipo pueden votar.';
  end if;
  insert into public.player_award_votes(week_start, award_type, voter_id, nominee_id)
  values(v_week_start, p_award_type, v_user_id, p_nominee_id)
  on conflict(week_start, award_type, voter_id)
  do update set nominee_id = excluded.nominee_id, created_at = now();
end;
$$;

revoke all on function public.get_player_award_candidates(text) from public, anon;
revoke all on function public.get_player_award_status() from public, anon;
revoke all on function public.finalize_player_awards(date) from public, anon, authenticated;
revoke all on function public.cast_player_award_vote(text, uuid) from public, anon;
grant execute on function public.get_player_award_candidates(text) to authenticated;
grant execute on function public.get_player_award_status() to authenticated;
grant execute on function public.cast_player_award_vote(text, uuid) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('team-logos', 'team-logos', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "Team owners upload their own logo" on storage.objects;
create policy "Team owners upload their own logo" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'team-logos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Team owners remove their own logo" on storage.objects;
create policy "Team owners remove their own logo" on storage.objects
  for delete to authenticated using (
    bucket_id = 'team-logos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
