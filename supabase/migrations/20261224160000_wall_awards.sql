-- Keep the event key after dismissal. Deletion detaches the post so discarded drafts stay discarded.
create table private.wall_awards(
 team_id uuid not null references public.teams on delete cascade,
 event_key text not null,
 post_id uuid unique references private.team_posts on delete set null deferrable initially deferred,
 kind text not null, player_id uuid references public.profiles on delete set null,
 detail text not null,
 primary key(team_id,event_key)
);
alter table private.wall_awards enable row level security;
revoke all on private.wall_awards from public,anon,authenticated;

create function private.make_wall_awards() returns int language plpgsql
security invoker set search_path='' as $$
declare inserted int;
begin
 with approved as (
  select e.*, date_trunc('week',activity_date::timestamp)::date wk
  from public.training_entries e where status='approved'
 ), weeks as (
  select distinct team_id,player_id,wk from approved
 ), runs as (
  select *,wk-7*(row_number() over(partition by team_id,player_id order by wk))::int grp from weeks
 ), scores as (
  select team_id,player_id,wk,count(*) n,sum(total) xp from approved
  where wk<date_trunc('week',now() at time zone 'America/Santiago')::date
    and (reviewed_at at time zone 'America/Santiago')::date<wk+7
  group by 1,2,3
 ), leaders as (
  select *,rank() over(partition by team_id,wk order by xp desc) as place from scores
 ), events(team_id,player_id,kind,period,detail) as (
  select team_id,player_id,'mvp',wk::text,xp||' XP · '||n||case when n=1 then ' actividad' else ' actividades' end
  from leaders where place=1
  union all
  select team_id,player_id,'streak','once','4 semanas consecutivas' from runs
  group by team_id,player_id,grp having count(*)>=4
  union all
  select team_id,player_id,'machine','once','10 entrenamientos' from approved
  group by team_id,player_id having count(*)>=10
  union all
  select team_id,player_id,'growth','once','+5 puntos de OVR' from approved
  group by team_id,player_id having sum(earned_ovr-previous_ovr)>=5
  union all
  select team_id,player_id,'tier',private.card_rarity(earned_ovr),
   case private.card_rarity(earned_ovr) when 'SILVER' then 'Plata' when 'GOLD' then 'Oro'
   when 'ELITE' then 'Élite' when 'DIAMOND' then 'Diamante' when 'LEGEND' then 'Leyenda' end||' · '||earned_ovr||' OVR'
  from approved where earned_ovr>previous_ovr and private.card_rarity(previous_ovr)<>private.card_rarity(earned_ovr)
  union all
  select team_id,null::uuid,'team',wk::text,'50 entrenamientos' from approved
  where activity_date<wk+5 group by team_id,wk having count(*)>=50
 ), fresh as (
  insert into private.wall_awards(team_id,event_key,post_id,kind,player_id,detail)
  select e.team_id,e.kind||':'||coalesce(e.player_id::text,'team')||':'||e.period,
    gen_random_uuid(),e.kind,e.player_id,e.detail
  from events e where e.player_id is null or exists(select 1 from public.profiles p
    where p.id=e.player_id and p.team_id=e.team_id and p.onboarding_completed)
  order by 1,2 on conflict(team_id,event_key) do nothing returning *
 )
 insert into private.team_posts(id,team_id,author,title,body,category,draft)
 select f.post_id,f.team_id,'DataFut · Automático',
 case kind when 'mvp' then 'MVP semanal' when 'streak' then 'En racha' when 'machine' then 'Máquina'
 when 'growth' then 'Evolución' when 'tier' then 'Nueva categoría' else 'Objetivo colectivo' end,
 case kind when 'team' then '¡Lo logramos! 50 entrenamientos antes del sábado. 💚'
 else '¡Grande, '||coalesce(nullif(trim(p.nickname),''),'crack')||'! 💚 '||
 case kind when 'mvp' then 'Primer lugar de la semana con '||detail||'.'
 when 'streak' then 'Cuatro semanas seguidas entrenando.'
 when 'machine' then 'Ya van 10 entrenamientos.'
 when 'growth' then 'Sumaste 5 puntos de OVR entrenando.'
 else 'Subiste a '||detail||'.' end end,'Noticias',true
 from fresh f left join public.profiles p on p.id=f.player_id;
 get diagnostics inserted=row_count;
 return inserted;
end $$;
revoke all on function private.make_wall_awards() from public,anon,authenticated;

-- Only admins can prepare artwork. Published images follow the normal private wall policy.
create function private.wall_award_art() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(a.post_id,jsonb_build_object(
  'kind',a.kind,'detail',a.detail,'name',case when a.kind='team' then
    case when t.slug='academia' then 'ACADEMIA SR' else t.name end else coalesce(p.nickname,'Jugador') end,
  'avatar',p.avatar_url,'position',p.position,'overall',s.overall,
  'week',case when a.kind in ('mvp','team') then split_part(a.event_key,':',3) end
 )),'{}'::jsonb)
 from private.wall_awards a join private.team_posts w on w.id=a.post_id and w.team_id=a.team_id
 join public.profiles admin on admin.team_id=a.team_id and admin.id=auth.uid()
 join public.teams t on t.id=a.team_id
 left join public.profiles p on p.id=a.player_id and p.team_id=a.team_id
 left join public.player_stats s on s.player_id=p.id
 where admin.role='admin' and admin.onboarding_completed and w.draft and w.fixture is null
$$;
create function public.wall_award_art() returns jsonb language sql stable security invoker set search_path='' as $$
 select private.wall_award_art()
$$;
revoke all on function public.wall_award_art(),private.wall_award_art() from public,anon,authenticated;
grant execute on function public.wall_award_art(),private.wall_award_art() to authenticated;

create extension if not exists pg_cron;
select cron.schedule('datafut-wall-awards','*/15 * * * *','select private.make_wall_awards()');
