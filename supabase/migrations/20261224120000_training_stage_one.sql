-- Arrays follow the card order: RIT, TIR, PAS, REG, DEF, FIS.
create table public.training_catalog(
 code text primary key, category text not null, title text not null,
 rewards integer[] not null check(cardinality(rewards)=6 and 0<=all(rewards)),
 minimum_minutes integer not null, sort_order integer not null
);
insert into public.training_catalog values
('legs','Gimnasio y fuerza','Rutina de piernas',array[20,30,0,0,0,60],1,0),
('upper','Gimnasio y fuerza','Tren superior',array[0,0,0,0,20,60],1,1),
('body','Gimnasio y fuerza','Full body',array[20,0,0,0,20,50],1,2),
('core','Gimnasio y fuerza','Abdomen y core',array[0,0,0,20,0,40],1,3),
('functional','Gimnasio y fuerza','Entrenamiento funcional',array[40,0,0,0,0,40],1,4),
('run','Cardio y resistencia','Trote de 30 minutos',array[40,0,0,0,0,40],30,5),
('bike','Cardio y resistencia','Bicicleta 45 minutos',array[20,0,0,0,0,40],45,6),
('speed','Cardio y resistencia','Velocidad',array[60,0,0,20,0,0],1,7),
('walk','Cardio y resistencia','Caminata 45 minutos',array[0,0,0,0,0,30],45,8),
('five','Fútbol y técnica','Futbolito 1 hora',array[20,0,40,40,0,0],60,9),
('eleven','Fútbol y técnica','Fútbol 11',array[0,0,40,0,20,40],1,10),
('finish','Fútbol y técnica','Definición',array[0,60,0,20,0,0],1,11),
('ball','Fútbol y técnica','Control de balón',array[0,0,20,60,0,0],1,12),
('pass','Fútbol y técnica','Pases',array[0,0,60,20,0,0],1,13),
('defense','Fútbol y técnica','Entrenamiento defensivo',array[0,0,0,0,60,20],1,14),
('padel','Otros deportes','Pádel',array[40,0,0,20,0,0],1,15),
('tennis','Otros deportes','Tenis',array[40,0,0,0,0,20],1,16),
('swim','Otros deportes','Natación',array[0,0,0,0,0,60],1,17),
('basket','Otros deportes','Básquetbol',array[40,0,0,0,20,0],1,18),
('other','Otros deportes','Otro deporte',array[20,0,0,0,0,20],1,19);

create table public.training_xp(
 player_id uuid primary key references public.profiles on delete cascade,
 progress integer[] not null default array[0,0,0,0,0,0]
);
create table public.training_entries(
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams,
 player_id uuid not null references public.profiles,
 player_name text not null,
 code text not null references public.training_catalog,
 title text not null, activity_date date not null, minutes int not null check(minutes between 1 and 1440),
 evidence text unique not null, fingerprint text not null,
 rewards int[] not null, total int not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 submitted_at timestamptz not null default now(),
 reviewed_at timestamptz, reviewer uuid, reason text, gains int[]
);
create unique index training_once on public.training_entries(player_id,activity_date,code) where status<>'rejected';
create unique index training_proof_once on public.training_entries(player_id,fingerprint) where status<>'rejected';
create index training_queue on public.training_entries(team_id,status,submitted_at);
alter table public.training_entries enable row level security;
alter table public.training_catalog enable row level security;
alter table public.training_xp enable row level security;
revoke all on public.training_catalog,public.training_entries,public.training_xp from public,anon,authenticated;
grant select on public.training_catalog,public.training_entries,public.training_xp to authenticated;
create policy training_read on public.training_catalog for select to authenticated using(true);
create policy own_xp on public.training_xp for select to authenticated using(player_id=(select auth.uid()));
create policy training_visible on public.training_entries for select to authenticated using(
 player_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid())
 and p.team_id=training_entries.team_id and p.role='admin' and p.onboarding_completed)
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('training-evidence','training-evidence',false,4000000,array['image/jpeg']);
create policy training_upload on storage.objects for insert to authenticated with check(
 bucket_id='training-evidence' and name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}[.]jpg$')
 and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','player')
 and p.team_id is not null and p.onboarding_completed)
);
create policy training_view on storage.objects for select to authenticated using(
 bucket_id='training-evidence' and (split_part(name,'/',1)=auth.uid()::text or
 exists(select 1 from public.training_entries e where e.evidence=objects.name))
);
create policy training_cleanup on storage.objects for delete to authenticated using(
 bucket_id='training-evidence' and split_part(name,'/',1)=auth.uid()::text
 and not exists(select 1 from public.training_entries e where e.evidence=objects.name)
);

create function private.training_cost(level_value int) returns int language sql immutable set search_path='' as $$
 select case when level_value<60 then 100 when level_value<70 then 150 when level_value<80 then 200
 when level_value<90 then 300 when level_value<95 then 450 else 600 end
$$;
create function private.training_submit(activity text, played date, duration int, photo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 person public.profiles%rowtype; item public.training_catalog%rowtype; proof text; entry_id uuid;
 points int; week_start date:=date_trunc('week',played::timestamp)::date;
 today date:=(now() at time zone 'America/Santiago')::date;
begin
 select * into person from public.profiles where id=auth.uid() and team_id is not null and onboarding_completed
   and role in ('admin','player') for update;
 if not found or not exists(select 1 from public.player_stats where player_id=person.id) then raise exception 'forbidden'; end if;
 select * into item from public.training_catalog where code=activity;
 if not found or played is null or played>today or duration is null or duration not between item.minimum_minutes and 1440 then raise exception 'invalid'; end if;
 if photo is null or split_part(photo,'/',1)<>person.id::text then raise exception 'proof'; end if;
 select metadata->>'eTag' into proof from storage.objects where bucket_id='training-evidence' and name=photo
   and metadata->>'mimetype'='image/jpeg' and (metadata->>'size')::int>0 for update;
 if proof is null then raise exception 'proof'; end if;
 if exists(select 1 from public.training_entries where player_id=person.id and status<>'rejected'
   and (fingerprint=proof or (code=activity and activity_date=played))) then raise exception 'duplicate'; end if;
 if (select count(*) from public.training_entries where player_id=person.id and status<>'rejected' and activity_date=played)>=2
   then raise exception 'daily'; end if;
 select sum(x) into points from unnest(item.rewards) x;
 if points+(select coalesce(sum(total),0) from public.training_entries where player_id=person.id
 and status<>'rejected' and activity_date>=week_start and activity_date<week_start+7)>600 then raise exception 'weekly'; end if;
 insert into public.training_entries(team_id,player_id,player_name,code,title,activity_date,minutes,evidence,fingerprint,rewards,total)
 values(person.team_id,person.id,coalesce(person.nickname,'Jugador'),activity,item.title,played,duration,photo,proof,item.rewards,points)
 returning id into entry_id;
 return entry_id;
end $$;
create function private.training_review(entry uuid, approve boolean, note text)
returns text language plpgsql security definer set search_path='' as $$
declare
 e public.training_entries%rowtype; s public.player_stats%rowtype; pos text;
 levels int[]; xp int[]; weights int[]; increases int[]:=array[0,0,0,0,0,0];
 result text; score double precision:=0; ovr int;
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
   select position into pos from public.profiles where id=e.player_id and team_id=e.team_id for share;
   -- Same order and weights as src/lib/player/rating.ts.
   weights:=case pos
    when 'POR' then array[5,5,15,10,35,30]
    when 'DFC' then array[10,5,15,10,35,25]
    when 'LI' then array[20,5,15,15,25,20]
    when 'LD' then array[20,5,15,15,25,20]
    when 'MCD' then array[10,5,25,15,25,20]
    when 'MC' then array[15,10,25,20,15,15]
    when 'MCO' then array[15,20,25,25,5,10]
    when 'MI' then array[20,10,20,20,15,15]
    when 'MD' then array[20,10,20,20,15,15]
    when 'EI' then array[25,25,15,25,3,7]
    when 'ED' then array[25,25,15,25,3,7]
    when 'DC' then array[20,35,10,20,5,10] end;
   select * into s from public.player_stats where player_id=e.player_id for update;
   if not found or weights is null then raise exception 'missing_stats'; end if;
   levels:=array[s.pace,s.shooting,s.passing,s.dribbling,s.defending,s.physical];
   insert into public.training_xp(player_id) values(e.player_id) on conflict do nothing;
   select progress into xp from public.training_xp where player_id=e.player_id for update;
   for i in 1..6 loop
     xp[i]:=xp[i]+e.rewards[i];
     while levels[i]<99 and xp[i]>=private.training_cost(levels[i]) loop
       xp[i]:=xp[i]-private.training_cost(levels[i]);
       levels[i]:=levels[i]+1; increases[i]:=increases[i]+1;
     end loop;
     if levels[i]=99 then xp[i]:=0; end if;
     score:=score+levels[i]*(weights[i]::double precision/100);
   end loop;
   ovr:=floor(score+0.5)::int;
   update public.player_stats set pace=levels[1],shooting=levels[2],passing=levels[3],
     dribbling=levels[4],defending=levels[5],physical=levels[6],overall=ovr,
     rarity=case when ovr>=75 then 'GOLD' when ovr>=65 then 'SILVER' else 'BRONZE' end,
     updated_at=now() where player_id=e.player_id;
   update public.training_xp set progress=xp where player_id=e.player_id;
   result:='approved';
 end if;
 update public.training_entries set status=result,reviewed_at=now(),reviewer=auth.uid(),gains=increases,
   reason=case when not approve then trim(note) end where id=entry;
 return result;
end $$;

create function public.training_submit(activity text, played date, duration int, photo text)
returns uuid language sql security invoker set search_path='' as $$
 select private.training_submit(activity, played, duration, photo)
$$;
create function public.training_review(entry uuid, approve boolean, note text)
returns text language sql security invoker set search_path='' as $$
 select private.training_review(entry, approve, note)
$$;
revoke all on function private.training_cost(int),private.training_submit(text,date,int,text),
 public.training_submit(text,date,int,text),private.training_review(uuid,boolean,text),public.training_review(uuid,boolean,text)
 from public,anon,authenticated;
grant execute on function private.training_submit(text,date,int,text),public.training_submit(text,date,int,text),
 private.training_review(uuid,boolean,text),public.training_review(uuid,boolean,text) to authenticated;
