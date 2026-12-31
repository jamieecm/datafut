alter table public.training_entries
 add column paired boolean not null default false,
 add column official boolean not null default false,
 add column bonuses int[] not null default array[0,0,0,0,0];
create index training_period on public.training_entries(player_id,activity_date);
create index training_team_period on public.training_entries(team_id,activity_date) where status='approved';

-- Keep the original API available to older clients.
create function private.submit_session(activity text, played date, duration int, photo text, paired boolean, official boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare eid uuid;
begin
 if official and activity<>'eleven' then raise exception 'invalid'; end if;
 eid:=private.training_submit(activity,played,duration,photo);
 update public.training_entries set paired=$5, official=$6 where id=eid;
 return eid;
end $$;
create function public.submit_session(activity text, played date, duration int, photo text, paired boolean, official boolean)
returns uuid language sql security invoker set search_path='' as $$
 select private.submit_session($1,$2,$3,$4,$5,$6)
$$;

-- Paired, official match, sessions, cardio, distinct disciplines.
create function private.mission_counts(person uuid, monday date, candidate uuid)
returns int[] language sql stable set search_path='' as $$
 select array[count(*) filter(where paired),count(*) filter(where official),count(*),
 count(*) filter(where c.category='Cardio y resistencia'),count(distinct c.category)]::int[]
 from public.training_entries t join public.training_catalog c using(code)
 where player_id=person and activity_date between monday and monday+6
 and (status='approved' or id=candidate)
$$;
revoke all on function private.mission_counts(uuid,date,uuid) from public,anon,authenticated;

create or replace function private.training_review(entry uuid, approve boolean, note text)
returns text language plpgsql security definer set search_path='' as $$
declare
 e public.training_entries%rowtype; s public.player_stats%rowtype; pos text;
 levels int[]; xp int[]; increases int[]:=array[0,0,0,0,0,0];
 result text; monday date; room int; done int[]; prior int[];
 targets int[]:=array[1,1,3,1,2]; prizes int[]:=array[30,40,50,20,30];
 attr int;
begin
 select * into e from public.training_entries where id=entry for update;
 if not found or approve is null or e.player_id=auth.uid() or not exists(
   select 1 from public.profiles where id=auth.uid() and team_id=e.team_id and role='admin' and onboarding_completed
 ) then raise exception 'forbidden'; end if;
 if e.status<>'pending' then raise exception 'reviewed'; end if;
 if not approve then
   if coalesce(length(trim(note)),0) not between 1 and 400 then raise exception 'reason'; end if;
   result:='rejected';
 else
   select position into pos from public.profiles where id=e.player_id and team_id=e.team_id for update;
   select * into s from public.player_stats where player_id=e.player_id for update;
   if not found or pos is null then raise exception 'missing_stats'; end if;
   levels:=array[s.pace,s.shooting,s.passing,s.dribbling,s.defending,s.physical];
   -- Serialize with submissions and other approvals using the player's profile lock.
   monday:=date_trunc('week',e.activity_date::timestamp)::date;
   select 600-coalesce(sum(total),0) into room from public.training_entries
     where player_id=e.player_id and activity_date between monday and monday+6 and status<>'rejected';
   if room<0 then raise exception 'weekly'; end if;
   prior:=private.mission_counts(e.player_id,monday,null);
   done:=private.mission_counts(e.player_id,monday,e.id);
   -- Reserve pending base XP first. Award each crossing once to the lowest
   -- non-maxed attribute trained by this session (ties in card order).
   select k into attr from generate_series(1,6) k where e.rewards[k]>0
     order by levels[k],k limit 1;
   for i in 1..5 loop
     if prior[i]<targets[i] and done[i]>=targets[i] then
       e.bonuses[i]:=least(room,prizes[i]);
       room:=room-e.bonuses[i];
       e.total:=e.total+e.bonuses[i];
       e.rewards[attr]:=e.rewards[attr]+e.bonuses[i];
     end if;
   end loop;
   insert into public.training_xp(player_id) values(e.player_id) on conflict do nothing;
   select progress into xp from public.training_xp where player_id=e.player_id for update;
   for i in 1..6 loop
     xp[i]:=xp[i]+e.rewards[i];
     while levels[i]<99 and xp[i]>=private.training_cost(levels[i]) loop
       xp[i]:=xp[i]-private.training_cost(levels[i]);
       levels[i]:=levels[i]+1; increases[i]:=increases[i]+1;
     end loop;
     if levels[i]=99 then xp[i]:=0; end if;
   end loop;
   update public.player_stats set pace=levels[1],shooting=levels[2],passing=levels[3],
     dribbling=levels[4],defending=levels[5],physical=levels[6],
     updated_at=now() where player_id=e.player_id;
   update public.training_xp set progress=xp where player_id=e.player_id;
   result:='approved';
 end if;
 update public.training_entries set total=e.total,rewards=e.rewards,bonuses=e.bonuses,status=result,reviewed_at=now(),reviewer=auth.uid(),gains=increases,
   reason=case when not approve then trim(note) end where id=entry;
 return result;
end $$;

-- Return only aggregate results for the caller's team and personal mission progress.
create function private.training_competition() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); club uuid; today date:=(now() at time zone 'America/Santiago')::date;
 monday date:=date_trunc('week',today::timestamp)::date;
 first_day date:=date_trunc('month',today::timestamp)::date;
begin
 select team_id into club from public.profiles where id=me and onboarding_completed;
 if club is null then return null; end if;
 return jsonb_build_object('today',today,'monday',monday,'counts',private.mission_counts(me,monday,null),
 'rows',coalesce((select jsonb_agg(r) from (
   select p.nickname as name,p.id=me as mine,
   count(*) filter(where activity_date>=monday) as sessions,
   coalesce(sum(total) filter(where activity_date>=monday),0) as weekly,
   count(*) filter(where activity_date>=first_day) as monthly_sessions,
   coalesce(sum(total) filter(where activity_date>=first_day),0) as monthly,
   count(*) filter(where activity_date between monday and monday+4) as contribution
   from public.training_entries t join public.profiles p on p.id=t.player_id and p.team_id=t.team_id
   where t.team_id=club and status='approved' and activity_date between least(monday,first_day) and today
   group by p.id order by p.nickname,p.id
 ) r),'[]'::jsonb));
end $$;
create function public.training_competition() returns jsonb language sql stable security invoker set search_path='' as $$
 select private.training_competition()
$$;
revoke all on function private.training_competition(),public.training_competition(),
 private.submit_session(text,date,int,text,boolean,boolean),public.submit_session(text,date,int,text,boolean,boolean)
 from public,anon,authenticated;
grant execute on function private.training_competition(),public.training_competition(),
 private.submit_session(text,date,int,text,boolean,boolean),public.submit_session(text,date,int,text,boolean,boolean)
 to authenticated;
