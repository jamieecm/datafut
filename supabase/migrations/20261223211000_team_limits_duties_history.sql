set local lock_timeout = '5s';
alter table public.team_players add column if not exists team_duty text
  check (team_duty in ('captain','delegate'));
alter table private.team_admin_events
  add column if not exists event_kind text not null default 'role',
  add column if not exists actor_name text,
  add column if not exists member_name text;
create index if not exists admin_events_team_idx on private.team_admin_events(team_id,id desc);

-- Snapshot the display names even if an account later changes its nickname.
create or replace function private.admin_event_names() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select nickname into new.actor_name from public.profiles where id=new.actor_id and team_id=new.team_id;
  if new.event_kind='duty' then
    select full_name into new.member_name from public.team_players where id=new.member_id and team_id=new.team_id;
  else
    select nickname into new.member_name from public.profiles where id=new.member_id and team_id=new.team_id;
  end if;
  return new;
end $$;
revoke all on function private.admin_event_names() from public,anon,authenticated;
drop trigger if exists admin_event_names on private.team_admin_events;
create trigger admin_event_names before insert on private.team_admin_events
for each row execute function private.admin_event_names();

-- Serialize changes on the same team, including account removal and deactivation.
create or replace function private.check_admin_count(club uuid) returns void
language plpgsql security definer set search_path='' as $$
declare total int; active int;
begin
  perform 1 from public.teams where id=club for update;
  if not found then return; end if;
  select count(*), count(*) filter(where onboarding_completed)
    into total,active from public.profiles where team_id=club and role='admin';
  if total>4 then raise exception 'max_admin'; end if;
  if active<1 then raise exception 'last_admin'; end if;
end $$;
revoke all on function private.check_admin_count(uuid) from public,anon,authenticated;

create or replace function private.guard_admin_count() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op<>'INSERT' and old.role='admin' then
    perform private.check_admin_count(old.team_id);
  end if;
  if tg_op<>'DELETE' and new.role='admin' then
    perform private.check_admin_count(new.team_id);
  end if;
  -- Admin grants and revocations already write an event in change_team_admin.
  if tg_op='UPDATE' and old.role<>new.role and old.role in ('player','coach')
    and new.role in ('player','coach') and auth.uid() is not null and new.team_id is not null then
    insert into private.team_admin_events(team_id,actor_id,member_id,previous_role,new_role)
      values(new.team_id,auth.uid(),new.id,old.role,new.role);
  end if;
  return null;
end $$;
revoke all on function private.guard_admin_count() from public,anon,authenticated;
drop trigger if exists team_admin_count on public.profiles;
create trigger team_admin_count after insert or delete or update of role,team_id,onboarding_completed
  on public.profiles for each row execute function private.guard_admin_count();

create or replace function private.require_first_admin() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform private.check_admin_count(new.id);
  return null;
end $$;
revoke all on function private.require_first_admin() from public,anon,authenticated;
drop trigger if exists team_first_admin on public.teams;
create constraint trigger team_first_admin after insert on public.teams
  deferrable initially deferred for each row execute function private.require_first_admin();

create or replace function private.limit_captains() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.team_duty='captain' and new.is_active then
    perform 1 from public.teams where id=new.team_id for update;
    if (select count(*) from public.team_players where team_id=new.team_id
        and team_duty='captain' and is_active)>3 then raise exception 'max_captains'; end if;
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
  if desired is null or desired not in ('none','captain','delegate') then raise exception 'invalid'; end if;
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
  update public.team_players set team_duty=nullif(desired,'none') where id=member;
  insert into private.team_admin_events(team_id,actor_id,member_id,previous_role,new_role,event_kind)
    values(club,actor,member,prior,desired,'duty');
  return desired;
end $$;
create or replace function public.set_team_duty(member uuid, expected text, desired text)
returns text language sql security invoker set search_path='' as $$
  select private.set_team_duty(member,expected,desired)
$$;

create or replace function private.team_role_history()
returns table(event_id bigint, changed_at timestamptz, actor text, member text, category text, before_value text, after_value text)
language sql stable security definer set search_path='' as $$
  select e.id,e.changed_at,coalesce(nullif(e.actor_name,''),a.nickname,'Cuenta anterior'),
    coalesce(nullif(e.member_name,''),m.nickname,'Integrante anterior'),e.event_kind,e.previous_role,e.new_role
  from private.team_admin_events e
  join public.profiles viewer on viewer.team_id=e.team_id and viewer.id=auth.uid()
  left join public.profiles a on a.id=e.actor_id and a.team_id=e.team_id
  left join public.profiles m on m.id=e.member_id and m.team_id=e.team_id and e.event_kind='role'
  where viewer.onboarding_completed and viewer.role in ('admin','owner')
  order by e.id desc
$$;
create or replace function public.team_role_history()
returns table(event_id bigint, changed_at timestamptz, actor text, member text, category text, before_value text, after_value text)
language sql stable security invoker set search_path='' as $$
  select * from private.team_role_history()
$$;
revoke all on function private.set_team_duty(uuid,text,text),public.set_team_duty(uuid,text,text),
 private.team_role_history(),public.team_role_history() from public,anon;
grant execute on function private.set_team_duty(uuid,text,text),public.set_team_duty(uuid,text,text),
 private.team_role_history(),public.team_role_history() to authenticated;
