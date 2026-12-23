set local lock_timeout='5s';
alter table public.team_players drop constraint if exists team_players_team_duty_check;
alter table public.team_players add constraint team_players_team_duty_check
  check (team_duty in ('captain','delegate','captain_delegate'));

create unique index if not exists one_active_delegate_per_team
  on public.team_players(team_id) where is_active and team_duty in ('delegate','captain_delegate');

create or replace function private.limit_captains() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.team_duty in ('captain','captain_delegate') and new.is_active then
    perform 1 from public.teams where id=new.team_id for update;
    if (select count(*) from public.team_players where team_id=new.team_id
        and team_duty in ('captain','captain_delegate') and is_active)>3 then raise exception 'max_captains'; end if;
  end if;
  return null;
end $$;
revoke all on function private.limit_captains() from public,anon,authenticated;
drop trigger if exists team_captain_limit on public.team_players;
create trigger team_captain_limit after insert or update of team_duty,team_id,is_active
  on public.team_players for each row execute function private.limit_captains();

create or replace function private.set_team_duty(member uuid, expected text, desired text)
returns text language plpgsql security definer set search_path='' as $$
declare club uuid; prior text; actor uuid:=auth.uid();
begin
  if desired is null or desired not in ('none','captain','delegate','captain_delegate') then raise exception 'invalid'; end if;
  select team_id into club from public.profiles where id=actor and onboarding_completed and role in ('admin','owner');
  if club is null then raise exception 'forbidden'; end if;
  perform 1 from public.teams where id=club for update;
  perform 1 from public.profiles where id=actor and team_id=club and onboarding_completed and role in ('admin','owner') for update;
  if not found then raise exception 'forbidden'; end if;
  select coalesce(team_duty,'none') into prior from public.team_players
    where id=member and team_id=club and is_active for update;
  if not found then raise exception 'forbidden'; end if;
  if prior is distinct from expected then raise exception 'stale'; end if;
  if prior=desired then return prior; end if;
  if desired in ('delegate','captain_delegate') and exists(
    select 1 from public.team_players where team_id=club and id<>member
      and is_active and team_duty in ('delegate','captain_delegate')
  ) then raise exception 'max_delegate'; end if;
  update public.team_players set team_duty=nullif(desired,'none') where id=member;
  insert into private.team_admin_events(team_id,actor_id,member_id,previous_role,new_role,event_kind)
    values(club,actor,member,prior,desired,'duty');
  return desired;
end $$;
