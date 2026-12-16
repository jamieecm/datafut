create table if not exists public.player_award_votes (
  week_start date not null,
  award_type text not null check (award_type in ('expert_player', 'match_player')),
  voter_id uuid not null references auth.users (id) on delete cascade,
  nominee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (week_start, award_type, voter_id),
  check (voter_id <> nominee_id)
);

create index if not exists player_award_votes_nominee_week_idx
  on public.player_award_votes (week_start, award_type, nominee_id);

alter table public.player_award_votes enable row level security;
revoke all on table public.player_award_votes from anon, authenticated;

create table if not exists public.player_awards (
  week_start date not null,
  award_type text not null check (award_type in ('expert_player', 'match_player')),
  winner_id uuid not null references public.profiles (id) on delete cascade,
  vote_count bigint not null check (vote_count > 0),
  awarded_at timestamptz not null default now(),
  primary key (week_start, award_type, winner_id)
);

alter table public.player_awards enable row level security;
revoke all on table public.player_awards from anon, authenticated;

create or replace function public.finalize_player_awards(p_before_week date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.player_awards (week_start, award_type, winner_id, vote_count)
  with totals as (
    select
      votes.week_start,
      votes.award_type,
      votes.nominee_id,
      count(*)::bigint as vote_count
    from public.player_award_votes as votes
    where votes.week_start < p_before_week
    group by votes.week_start, votes.award_type, votes.nominee_id
  ), leaders as (
    select
      totals.*,
      max(totals.vote_count) over (
        partition by totals.week_start, totals.award_type
      ) as highest_vote_count
    from totals
  )
  select leaders.week_start, leaders.award_type, leaders.nominee_id, leaders.vote_count
  from leaders
  where leaders.vote_count = leaders.highest_vote_count
  on conflict (week_start, award_type, winner_id) do nothing;
end;
$$;

create or replace function public.get_player_award_candidates(p_award_type text)
returns table (
  candidate_id uuid,
  nickname text,
  "position" text,
  avatar_url text,
  vote_count bigint,
  has_voted boolean,
  is_self boolean,
  is_winner boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_week_start date := date_trunc(
    'week',
    timezone('America/Santiago', now())
  )::date;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para consultar la votación.';
  end if;

  if p_award_type is null or p_award_type not in ('expert_player', 'match_player') then
    raise exception 'Tipo de reconocimiento no válido.';
  end if;

  perform public.finalize_player_awards(v_week_start);

  return query
  with vote_summary as (
    select votes.nominee_id, count(*)::bigint as total
    from public.player_award_votes as votes
    where votes.week_start = v_week_start
      and votes.award_type = p_award_type
    group by votes.nominee_id
  ), current_vote as (
    select votes.nominee_id
    from public.player_award_votes as votes
    where votes.week_start = v_week_start
      and votes.award_type = p_award_type
      and votes.voter_id = v_user_id
  ), candidates as (
    select
      profiles.id,
      coalesce(nullif(trim(profiles.nickname), ''), 'Jugador') as nickname,
      coalesce(profiles.position, '') as "position",
      coalesce(profiles.avatar_url, '') as avatar_url,
      coalesce(vote_summary.total, 0)::bigint as vote_count,
      coalesce(current_vote.nominee_id = profiles.id, false) as has_voted,
      (profiles.id = v_user_id) as is_self
    from public.profiles as profiles
    left join vote_summary on vote_summary.nominee_id = profiles.id
    left join current_vote on true
    where profiles.onboarding_completed = true
  ), ranked as (
    select
      candidates.*,
      max(candidates.vote_count) over () as highest_vote_count
    from candidates
  )
  select
    ranked.id,
    ranked.nickname,
    ranked."position",
    ranked.avatar_url,
    ranked.vote_count,
    ranked.has_voted,
    ranked.is_self,
    (ranked.vote_count > 0 and ranked.vote_count = ranked.highest_vote_count)
  from ranked
  order by ranked.vote_count desc, ranked.nickname asc;
end;
$$;

create or replace function public.get_player_award_status()
returns table (
  award_type text,
  week_start date,
  vote_count bigint,
  provisional boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_week_start date := date_trunc(
    'week',
    timezone('America/Santiago', now())
  )::date;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para consultar tus reconocimientos.';
  end if;

  perform public.finalize_player_awards(v_week_start);

  return query
  select awards.award_type, awards.week_start, awards.vote_count, false
  from public.player_awards as awards
  where awards.winner_id = v_user_id
  union all
  select votes.award_type, v_week_start, count(*)::bigint, true
  from public.player_award_votes as votes
  where votes.week_start = v_week_start
    and votes.nominee_id = v_user_id
  group by votes.award_type
  having count(*) = (
    select max(counted_votes.total)
    from (
      select count(*)::bigint as total
      from public.player_award_votes as counted_votes
      where counted_votes.week_start = v_week_start
        and counted_votes.award_type = votes.award_type
      group by counted_votes.nominee_id
    ) as counted_votes
  );
end;
$$;

create or replace function public.cast_player_award_vote(
  p_award_type text,
  p_nominee_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_week_start date := date_trunc(
    'week',
    timezone('America/Santiago', now())
  )::date;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para votar.';
  end if;

  if p_award_type is null or p_award_type not in ('expert_player', 'match_player') then
    raise exception 'Tipo de reconocimiento no válido.';
  end if;

  if p_nominee_id = v_user_id then
    raise exception 'No puedes votar por tu propio perfil.';
  end if;

  if not exists (
    select 1 from public.profiles as profiles
    where profiles.id = p_nominee_id
      and profiles.onboarding_completed = true
  ) then
    raise exception 'El jugador seleccionado no está disponible para votar.';
  end if;

  insert into public.player_award_votes (
    week_start, award_type, voter_id, nominee_id
  ) values (
    v_week_start, p_award_type, v_user_id, p_nominee_id
  )
  on conflict (week_start, award_type, voter_id)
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
