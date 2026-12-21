-- Shared team wall. Clients may only use the authenticated RPC.
create table private.team_posts(
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id),
 author text not null,author_id uuid references public.profiles(id) on delete set null,
 title text not null check(length(trim(title)) between 1 and 110),
 body text not null check(length(body)<=4000),
 category text not null check(category in ('Comunicados','Noticias','Convocatorias','Avisos')),
 pinned boolean not null default false,draft boolean not null,
 created_at timestamptz not null default now(),
 photos text[] not null default '{}',
 fixture jsonb,closed boolean not null default false,
 check((category='Convocatorias')=(fixture is not null)),
 check(cardinality(photos)<=10 and (fixture is null or cardinality(photos)=0))
);
create unique index team_wall_pin on private.team_posts(team_id) where pinned;
create index team_wall_recent on private.team_posts(team_id,created_at desc);
create table private.team_attendance(
 post_id uuid references private.team_posts on delete cascade,
 player_id uuid references public.team_players,
 status text not null default '' check(status in ('','Asistiré','No asistiré','Por confirmar')),
 reason text not null default '' check(length(reason)<=160),
 primary key(post_id,player_id)
);
create index team_attendance_member on private.team_attendance(player_id);
create table private.team_reactions(
 post_id uuid references private.team_posts on delete cascade,
 member uuid references public.profiles on delete cascade,
 face text not null check(face in ('👏','🔥','💚','😢')),
 primary key(post_id,member)
);
create table private.team_reads(
 post_id uuid references private.team_posts on delete cascade,
 member uuid references public.profiles on delete cascade,
 primary key(post_id,member)
);
alter table private.team_posts enable row level security;
alter table private.team_attendance enable row level security;
alter table private.team_reads enable row level security;
alter table private.team_reactions enable row level security;
revoke all on private.team_posts,private.team_attendance,private.team_reads,private.team_reactions from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('vestuario','vestuario',false,4000000,array['image/jpeg']);
create function private.wall_photo_allowed(path text,op text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles u where u.id=auth.uid() and u.onboarding_completed
 and split_part(path,'/',1)=u.team_id::text and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
 and case op
 when 'read' then u.role='admin' or exists(select 1 from private.team_posts p where p.team_id=u.team_id and not p.draft and path=any(p.photos))
 when 'insert' then u.role='admin'
 when 'delete' then u.role='admin' and not exists(select 1 from private.team_posts p where p.team_id=u.team_id and path=any(p.photos))
 else false end)
$$;
revoke all on function private.wall_photo_allowed(text,text) from public,anon;
grant execute on function private.wall_photo_allowed(text,text) to authenticated;
create policy wall_read on storage.objects for select to authenticated using(bucket_id='vestuario' and private.wall_photo_allowed(name,'read'));
create policy wall_upload on storage.objects for insert to authenticated with check(bucket_id='vestuario' and private.wall_photo_allowed(name,'insert'));
create policy wall_delete on storage.objects for delete to authenticated using(bucket_id='vestuario' and private.wall_photo_allowed(name,'delete'));

create function private.team_wall(op text,k uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); club uuid; rights text; admin boolean; nick text;
 oldpost private.team_posts%rowtype; m jsonb; ids uuid[]; pics text[]; removed text[]:='{}';
 response jsonb; target uuid; draft_mode boolean; pin boolean;
begin
 select team_id,role,nickname into club,rights,nick from public.profiles where id=uid and onboarding_completed;
 if club is null or rights is null then raise exception 'forbidden'; end if;
 admin:=rights='admin';
 if op='unread' then
 return (select to_jsonb(count(*)) from private.team_posts p where team_id=club and not draft
 and not exists(select from private.team_reads r where r.member=uid and r.post_id=p.id));
 end if;
 if op in ('save','pin','delete','close') then
   if not admin then raise exception 'forbidden';end if;
   perform 1 from public.teams where id=club for update;
 end if;
 if op='share' and not admin then raise exception 'forbidden';end if;
 if op<>'list' and not(op='save' and k is null) then
   select * into oldpost from private.team_posts where id=k and team_id=club and (admin or not draft) for update;
   if not found then raise exception 'missing';end if;
   if oldpost.draft and op not in ('delete','save') then raise exception 'forbidden';end if;
 end if;
 case op
 when 'list','share' then null;
 when 'seen' then
   insert into private.team_reads values(k,uid) on conflict do nothing;
 when 'react' then
   if rights<>'player' or oldpost.fixture is not null then raise exception 'forbidden'; end if;
   if payload='""'::jsonb then delete from private.team_reactions where post_id=k and member=uid;
   else insert into private.team_reactions values(k,uid,payload#>>'{}')
     on conflict(post_id,member) do update set face=excluded.face;end if;
 when 'attendance' then
   target:=(payload->>'id')::uuid;
   if oldpost.closed or oldpost.fixture is null or not(admin or
    (rights in ('player','coach') and exists(select from public.team_players t
    where t.id=target and t.team_id=club and t.profile_id=uid and t.is_active))) then raise exception 'forbidden';end if;
   if coalesce(payload->>'status','')='' then raise exception 'invalid';end if;
   update private.team_attendance set status=payload->>'status',
    reason=case when payload->>'status'='No asistiré' then trim(coalesce(payload->>'reason','')) else '' end
    where post_id=k and player_id=target;
   if not found then raise exception 'forbidden';end if;
 when 'close' then
   if oldpost.fixture is null or jsonb_typeof(payload) is distinct from 'boolean' then raise exception 'invalid';end if;
   update private.team_posts set closed=payload::boolean where id=k;
 when 'pin' then
   update private.team_posts set pinned=false where team_id=club and pinned;
   update private.team_posts set pinned=not oldpost.pinned where id=k;
 when 'delete' then
   removed:=oldpost.photos;
   delete from private.team_posts where id=k;
 when 'save' then
   m:=nullif(payload->'match','null'::jsonb);
   if k is not null and (m is null)<>(oldpost.fixture is null) then raise exception 'invalid'; end if;
   if m is not null then
     ids:=array(select value::uuid from jsonb_array_elements_text(m->'ids'));
     if cardinality(ids)=0 or cardinality(ids)<>(select count(*) from public.team_players t where t.team_id=club and t.is_active and t.id=any(ids))
       or coalesce(length(trim(m->>'rival')),0) not between 1 and 65
       or coalesce(length(trim(m->>'pitch')),0) not between 1 and 60
       or coalesce(m->>'day','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or coalesce(m->>'meet','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(m->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or (m->>'meet')>(m->>'start') then raise exception 'invalid';end if;
     m:=jsonb_build_object('rival',m->>'rival','day',(m->>'day')::date,'pitch',m->>'pitch','meet',m->>'meet','start',m->>'start');
   end if;
   pics:=array(select value from jsonb_array_elements_text(payload->'photos'));
   if cardinality(pics)<>(select count(*) from storage.objects o where o.bucket_id='vestuario'
    and o.name=any(pics) and split_part(o.name,'/',1)=club::text)
    or exists(select from private.team_posts p where p.team_id=club and p.id is distinct from k and p.photos && pics)
    then raise exception 'invalid';end if;
   removed:=array(select x from unnest(oldpost.photos) x where not(x=any(pics)));
   draft_mode:=(payload->>'draft')::boolean;
   pin:=not draft_mode and (payload->>'pinned')::boolean;
   if pin then update private.team_posts set pinned=false where team_id=club and pinned;end if;
   if k is null then
    insert into private.team_posts(team_id,author_id,author,title,body,category,pinned,draft,photos,fixture)
    values(club,uid,coalesce(nick,'Admin'),trim(payload->>'title'),payload->>'body',payload->>'category',pin,draft_mode,pics,m) returning id into k;
   else
    update private.team_posts set title=trim(payload->>'title'),body=payload->>'body',category=payload->>'category',
    pinned=pin,draft=draft_mode,photos=pics,fixture=m,created_at=case when draft and not draft_mode then now() else created_at end where id=k;
    if draft_mode then delete from private.team_reads where post_id=k;end if;
   end if;
   if m is not null then
    delete from private.team_attendance where post_id=k and not(player_id=any(ids));
    insert into private.team_attendance(post_id,player_id) select k,unnest(ids) on conflict do nothing;
   end if;
 else raise exception 'invalid';
 end case;
 select coalesce(jsonb_agg(
 jsonb_build_object('id',p.id,'title',p.title,'body',p.body,'category',p.category,'author',p.author,
 'created',floor(extract(epoch from p.created_at)*1000),'pinned',p.pinned,'draft',p.draft,'photos',p.photos,
 'views',case when admin then (select count(*) from private.team_reads r where r.post_id=p.id) else 0 end,
 'seen',exists(select from private.team_reads r where r.post_id=p.id and r.member=uid),
 'mine',coalesce((select face from private.team_reactions r where r.post_id=p.id and r.member=uid),''),
 'counts',(select jsonb_build_array(count(*) filter(where face='👏'),count(*) filter(where face='🔥'),count(*) filter(where face='💚'),count(*) filter(where face='😢')) from private.team_reactions where post_id=p.id))
 || case when p.fixture is null then '{}'::jsonb else
 jsonb_build_object('match',p.fixture||jsonb_build_object('ids',att.ids),
 'attendance',jsonb_build_object('closed',p.closed,'players',att.players)) end
 order by p.pinned desc,p.created_at desc,p.id),'[]') into response
 from private.team_posts p
 left join lateral (
 select jsonb_agg(t.id order by t.full_name) ids,
 jsonb_agg(jsonb_build_object('id',t.id,'name',t.full_name,'status',a.status,
 'self',coalesce(t.profile_id=uid and t.is_active,false))
 || case when admin or rights='coach' then jsonb_build_object('reason',a.reason) else '{}'::jsonb end order by t.full_name) players
 from private.team_attendance a join public.team_players t on t.id=a.player_id and t.team_id=club where a.post_id=p.id
 ) att on true
 where p.team_id=club and (admin or not p.draft) and (op<>'share' or p.id=k);
 return jsonb_build_object('entries',response,'removed',removed);
end $$;
revoke all on function private.team_wall(text,uuid,jsonb) from public,anon;
grant execute on function private.team_wall(text,uuid,jsonb) to authenticated;
create function public.team_wall(op text,k uuid default null,payload jsonb default null) returns jsonb
language sql security invoker set search_path='' as $$select private.team_wall(op,k,payload)$$;
revoke all on function public.team_wall(text,uuid,jsonb) from public,anon;
grant execute on function public.team_wall(text,uuid,jsonb) to authenticated;
