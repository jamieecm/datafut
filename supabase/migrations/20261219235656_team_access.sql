set local lock_timeout = '5s';
alter table public.teams
  add column match_venue text not null default 'Complejo Norte · Cancha 2' check (length(trim(match_venue)) between 1 and 90),
  add column match_opponent text not null default 'Unión Central' check (length(trim(match_opponent)) between 1 and 60);

revoke truncate,trigger,references on public.profiles, public.teams from anon, authenticated;
revoke execute on function public.create_team_for_current_user(text,text,text,jsonb) from public,anon,authenticated;
grant update(match_venue, match_opponent) on public.teams to authenticated;
create policy "Staff manage fixtures" on public.teams for update to authenticated
using (exists (select 1 from public.profiles a where a.id=(select auth.uid()) and a.team_id=teams.id and a.role in ('admin','owner')))
with check (exists (select 1 from public.profiles a where a.id=(select auth.uid()) and a.team_id=teams.id and a.role in ('admin','owner')));

create function public.can_manage_own_team(target uuid) returns boolean language sql stable
security invoker set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and team_id=target and role in ('admin','owner'));
$$;
revoke execute on function public.can_manage_own_team(uuid) from public,anon;
grant execute on function public.can_manage_own_team(uuid) to authenticated;
create policy "Staff manage team members" on public.profiles for update to authenticated
using (role in ('coach','player') and public.can_manage_own_team(team_id))
with check (role in ('coach','player') and public.can_manage_own_team(team_id));

-- Preserve the existing assignment guard for registration. Never trust a client-supplied role.
create or replace function public.guard_profile_team_assignment()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
  actor uuid := auth.uid();
  joining boolean := coalesce(current_setting('datafut.allow_team_assignment',true)='on',false);
begin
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
end $$;
create policy "Avatar uploads stay in own directory" on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'player-avatars' or (
  (storage.foldername(name))[1]=(select auth.uid())::text and not exists
  (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='coach' and p.onboarding_completed)
));
