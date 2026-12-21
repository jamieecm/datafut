create table public.player_link_requests (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id),
 player_id uuid not null references public.team_players(id),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_at timestamptz not null default now(),
 decided_at timestamptz,
 decided_by uuid references public.profiles(id) on delete set null
);
create unique index one_open_player_request on public.player_link_requests(profile_id) where status='pending';
create index link_request_team on public.player_link_requests(team_id,status);
create index link_request_player on public.player_link_requests(player_id);
create index link_request_history on public.player_link_requests(profile_id,created_at desc);
create index link_request_reviewer on public.player_link_requests(decided_by);
alter table public.player_link_requests enable row level security;
revoke all on public.player_link_requests from public, anon, authenticated;
grant select on public.player_link_requests to authenticated;
create policy read_player_requests on public.player_link_requests for select to authenticated
 using(exists(select 1 from public.profiles me where me.id=(select auth.uid())
 and me.team_id=player_link_requests.team_id and (me.id=player_link_requests.profile_id or me.role='admin')));
-- All links now require a request and a separate administrator decision.
revoke update(profile_id) on public.team_players from authenticated;
drop policy team_players_admin_link on public.team_players;

create schema if not exists private;
grant usage on schema private to authenticated;
create function private.process_player_link(p_action text,p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 club uuid;
 actor_role text;
 req public.player_link_requests%rowtype;
begin
 select team_id,role into club,actor_role from public.profiles
 where id=actor and onboarding_completed;
 if actor is null or club is null or actor_role not in ('player','admin') then
   raise exception 'not_allowed';
 end if;
 -- Serialize competing decisions for this team, including duplicate submissions.
 perform 1 from public.teams where id=club for update;
 if p_action='request' then
   if exists(select 1 from public.team_players where profile_id=actor)
      or not exists(select 1 from public.team_players where id=p_id and team_id=club and is_active and profile_id is null)
   then raise exception 'unavailable'; end if;
   insert into public.player_link_requests(team_id,player_id,profile_id) values(club,p_id,actor);
   return;
 end if;
 select * into req from public.player_link_requests where id=p_id and team_id=club and status='pending' for update;
 if not found then raise exception 'unavailable'; end if;
 if p_action='cancel' and req.profile_id=actor then
   update public.player_link_requests set status='cancelled',decided_at=now(),decided_by=actor where id=req.id;
   return;
 end if;
 if actor_role<>'admin' or req.profile_id=actor or p_action is null or p_action not in ('approve','reject') then
   raise exception 'not_allowed';
 end if;
 if p_action='approve' then
   update public.team_players tp set profile_id=req.profile_id,nickname=p.nickname
   from public.profiles p where tp.id=req.player_id and tp.team_id=club and tp.profile_id is null and tp.is_active
   and p.id=req.profile_id and p.team_id=club and p.onboarding_completed and p.role in ('player','admin');
   if not found then raise exception 'unavailable'; end if;
   update public.player_link_requests set status='rejected',decided_at=now(),decided_by=actor
   where player_id=req.player_id and team_id=club and status='pending' and id<>req.id;
 end if;
 update public.player_link_requests set status=case when p_action='approve' then 'approved' else 'rejected' end,
   decided_at=now(),decided_by=actor where id=req.id;
end $$;
revoke all on function private.process_player_link(text,uuid) from public,anon,authenticated;
grant execute on function private.process_player_link(text,uuid) to authenticated;
create function public.process_player_link(p_action text,p_id uuid) returns void
language sql security invoker set search_path='' as $$
 select private.process_player_link(p_action,p_id);
$$;
revoke all on function public.process_player_link(text,uuid) from public,anon,authenticated;
grant execute on function public.process_player_link(text,uuid) to authenticated;
