-- Delegation is scoped to one team. Existing administrators revert to player.
set local lock_timeout = '5s';
alter table public.profiles add column if not exists admin_previous_role text
  check (admin_previous_role is null or (role='admin' and admin_previous_role in ('player','coach')));

create table if not exists private.team_admin_events (
  id bigint generated always as identity primary key,
  team_id uuid not null,
  actor_id uuid not null,
  member_id uuid not null,
  previous_role text not null,
  new_role text not null,
  changed_at timestamptz not null default now()
);
alter table private.team_admin_events enable row level security;
revoke all on private.team_admin_events from public, anon, authenticated;

create or replace function private.change_team_admin(member_id uuid, expected_role text, requested_role text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  club uuid;
  target public.profiles%rowtype;
  destination text;
begin
  if actor is null or actor=member_id or member_id is null then raise exception 'forbidden'; end if;
  select p.team_id into club from public.profiles p where p.id=actor
    and p.role in ('admin','owner') and p.onboarding_completed;
  if club is null then raise exception 'forbidden'; end if;
  -- Serialize simultaneous grants/revocations and recheck the actor after waiting.
  perform 1 from public.teams where id=club for update;
  perform 1 from public.profiles p where p.id=actor and p.team_id=club
    and p.role in ('admin','owner') and p.onboarding_completed for update;
  if not found then raise exception 'forbidden'; end if;
  select p.* into target from public.profiles p where p.id=member_id
    and p.team_id=club and p.onboarding_completed for update;
  if not found or target.role not in ('player','coach','admin') then raise exception 'forbidden'; end if;
  if target.role is distinct from expected_role then raise exception 'stale'; end if;
  destination := case when target.role='admin' then coalesce(target.admin_previous_role,'player') else 'admin' end;
  if destination is distinct from requested_role then raise exception 'stale'; end if;
  if target.role='admin' and not exists (
    select 1 from public.profiles p where p.team_id=club and p.id<>member_id
      and p.role='admin' and p.onboarding_completed
  ) then raise exception 'last_admin'; end if;

  perform set_config('datafut.admin_target', member_id::text, true);
  update public.profiles set role=destination,
    admin_previous_role=case when destination='admin' then target.role end,
    updated_at=now() where id=target.id;
  perform set_config('datafut.admin_target', '', true);
  insert into private.team_admin_events(team_id,actor_id,member_id,previous_role,new_role)
    values(club,actor,target.id,target.role,destination);
  return destination;
end $$;
revoke all on function private.change_team_admin(uuid,text,text) from public,anon;
grant execute on function private.change_team_admin(uuid,text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.guard_profile_team_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  joining boolean := coalesce(current_setting('datafut.allow_team_assignment',true)='on',false);
begin
  if tg_op='INSERT' and new.admin_previous_role is not null then raise exception 'Protected role'; end if;
  if tg_op='UPDATE' then
    -- Only the controlled function may cross the administrator boundary.
    if actor is not null and actor<>old.id
      and current_setting('datafut.admin_target',true)=old.id::text
      and current_user=(select pg_get_userbyid(proowner) from pg_proc
        where oid='private.change_team_admin(uuid,text,text)'::regprocedure)
      and (to_jsonb(new)-array['role','admin_previous_role','updated_at']) =
          (to_jsonb(old)-array['role','admin_previous_role','updated_at']) then
      return new;
    end if;
    if new.admin_previous_role is distinct from old.admin_previous_role then raise exception 'Protected role'; end if;
  end if;
  if actor is null and joining then return new; end if;
  if tg_op='INSERT' then
    if new.role <> 'player' or (new.team_id is not null and not joining) then
      raise exception 'Invalid initial membership';
    end if;
    return new;
  end if;
  if old.id is distinct from new.id then raise exception 'Immutable account'; end if;
  if old.team_id is distinct from new.team_id then
    if not joining or actor is distinct from old.id or old.team_id is not null or new.role <> old.role then
      raise exception 'Invalid team change';
    end if;
  end if;
  if actor=old.id then
    if new.role is distinct from old.role or (old.role='coach' and old.onboarding_completed) then
      raise exception 'Read only';
    end if;
  elsif actor is not null then
    if old.role not in ('coach','player') or new.role not in ('coach','player')
      or not exists(select 1 from public.profiles a where a.id=actor and a.team_id=old.team_id and a.role in ('admin','owner'))
      or (to_jsonb(new)-array['role','nickname','position','secondary_positions','updated_at']) is distinct from
         (to_jsonb(old)-array['role','nickname','position','secondary_positions','updated_at']) then
      raise exception 'Invalid staff edit';
    end if;
  elsif new.role is distinct from old.role then raise exception 'Protected role';
  end if;
  return new;
end $function$;

create or replace function public.change_team_admin(member_id uuid, expected_role text, requested_role text)
returns text language sql security invoker set search_path='' as $$
  select private.change_team_admin(member_id,expected_role,requested_role)
$$;
revoke all on function public.change_team_admin(uuid,text,text) from public,anon;
grant execute on function public.change_team_admin(uuid,text,text) to authenticated;
